"""Adding a note, saving one and storing its media, with the checks that keep the collection safe.
The page can't skip them, and nothing here can delete a note. The cases in
`tests/contract/page-writes.json` are their spec.
"""

import base64
import re
from collections.abc import Callable
from http import HTTPStatus
from typing import TypedDict, TypeGuard

from anki.collection import Collection, OpChanges

from . import ankiconnect
from .api_response import ApiError, ApiResponse
from .note_type import DECK, FIELD_NAMES, NOTE_TYPE, TAGS

# Card webviews load from the media folder, so a stored `.html` or `.svg` could run script there.
STORABLE_FILENAME = re.compile(r"[^/\\]+\.(jpg|mp3)")
# Past this, JavaScript no longer holds every whole number, so the page can't name such a note.
MAX_SAFE_INTEGER = 2**53 - 1


class LoadedNote(TypedDict):
    """A note as the page holds it, `LoadedNote` in `apps/editor/src/lib/api/anki.ts`."""

    noteId: int
    mod: int
    fields: dict[str, str]


def add_note(collection: Collection, request: object) -> ApiResponse:
    match request:
        case {"fields": fields, "allowDuplicate": bool(allow_duplicate), **rest} if (
            not rest and _is_text_by_name(fields)
        ):
            pass
        case _:
            raise ApiError(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, and whether to allow a "
                "duplicate",
            )
    _refuse_unknown_fields(fields)

    new_note: ankiconnect.NewNote = {
        "deckName": DECK,
        "modelName": NOTE_TYPE,
        "fields": fields,
        "tags": TAGS,
        "options": {"allowDuplicate": allow_duplicate},
    }
    try:
        note_id, changes = _ask_anki(
            "addNote", lambda: ankiconnect.add_note_with_changes(collection, new_note)
        )
    except ankiconnect.DuplicateRefusal:
        raise ApiError(
            HTTPStatus.CONFLICT, "Your deck already has a word with this Hebrew."
        ) from None
    return _answer_with_note(collection, note_id, changes)


def save_note(collection: Collection, note_id_in_path: str, request: object) -> ApiResponse:
    note_id = _parse_note_id(note_id_in_path)
    match request:
        # Python counts a bool as an int.
        case {"fields": fields, "mod": int() | float() as mod, **rest} if (
            not rest and _is_text_by_name(fields) and not isinstance(mod, bool)
        ):
            pass
        case _:
            raise ApiError(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, and the mod the note "
                "loaded with",
            )
    _refuse_unknown_fields(fields)
    if not fields:
        raise ApiError(HTTPStatus.BAD_REQUEST, "No fields to save")

    # So an edit made in Anki, or synced in, since the page loaded the note is never overwritten.
    # Reviewing a card leaves `mod` alone.
    if _loaded_note(collection, note_id)["mod"] != mod:
        raise ApiError(HTTPStatus.CONFLICT, "This word changed in Anki since you opened it here.")

    changes = _ask_anki(
        "updateNoteFields",
        lambda: ankiconnect.update_note_fields_with_changes(
            collection, {"id": note_id, "fields": fields}
        ),
    )
    return _answer_with_note(collection, note_id, changes)


def store_media(collection: Collection, request: object) -> ApiResponse:
    match request:
        case {"filename": str(filename), "data": str(data), **rest} if (
            not rest and STORABLE_FILENAME.fullmatch(filename) and _is_base64(data)
        ):
            pass
        case _:
            raise ApiError(
                HTTPStatus.BAD_REQUEST,
                "filename must be a .jpg or .mp3 file name, and data its bytes in base64, under "
                "8 MiB",
            )
    stored_filename = _ask_anki(
        "storeMediaFile",
        lambda: ankiconnect.store_media_file(collection, filename, data, deleteExisting=False),
    )
    return ApiResponse(HTTPStatus.OK, {"filename": stored_filename})


def _is_text_by_name(fields: object) -> TypeGuard[dict[str, str]]:
    # JSON's keys are always strings.
    return isinstance(fields, dict) and all(isinstance(text, str) for text in fields.values())


def _refuse_unknown_fields(fields: dict[str, str]) -> None:
    unknown = [name for name in fields if name not in FIELD_NAMES]
    if unknown:
        raise ApiError(HTTPStatus.BAD_REQUEST, f"Unknown fields: {', '.join(unknown)}")


def _is_base64(data: str) -> bool:
    try:
        return base64.b64decode(data, validate=True) != b""
    except ValueError:
        return False


def _parse_note_id(note_id_in_path: str) -> int:
    # The length first, because Python refuses to parse a number thousands of digits long.
    if re.fullmatch(r"[1-9][0-9]{0,15}", note_id_in_path):
        note_id = int(note_id_in_path)
        if note_id <= MAX_SAFE_INTEGER:
            return note_id
    raise ApiError(HTTPStatus.BAD_REQUEST, "The note id must be a number")


def _ask_anki[T](action_name: str, write: Callable[[], T]) -> T:
    try:
        return write()
    except ankiconnect.DuplicateRefusal:
        raise
    # In the words AnkiConnect would use for any failure.
    except Exception as error:
        raise ApiError(
            HTTPStatus.BAD_GATEWAY, f"AnkiConnect refused {action_name}: {error}"
        ) from error


def _loaded_note(collection: Collection, note_id: int) -> LoadedNote:
    note = ankiconnect.note_info(collection, note_id)
    # The page can't read the fields of a note of another type.
    if note is None or note["modelName"] != NOTE_TYPE:
        raise ApiError(
            HTTPStatus.NOT_FOUND, "Anki no longer has the word you chose. Was it deleted in Anki?"
        )
    return {
        "noteId": note["noteId"],
        "mod": note["mod"],
        "fields": {name: field["value"] for name, field in note["fields"].items()},
    }


def _answer_with_note(collection: Collection, note_id: int, changes: OpChanges) -> ApiResponse:
    # Read again, since Anki may not keep a field exactly as it was sent.
    return ApiResponse(HTTPStatus.OK, _loaded_note(collection, note_id), changes=changes)
