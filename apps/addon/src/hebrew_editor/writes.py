"""Adding a note, saving one and storing its media, with the checks that keep the collection safe.
The page can't skip them, and nothing here can delete a note. The cases in
`tests/contract/page-writes.json` are their spec.
"""

import base64
import re
from collections.abc import Generator
from contextlib import contextmanager
from http import HTTPStatus
from typing import TypedDict, TypeGuard

from anki.collection import Collection, OpChanges
from anki.errors import NotFoundError
from anki.notes import Note, NoteFieldsCheckResult, NoteId

from .api_response import ApiResponse, AppBug, LearnerFacingError
from .note_type import DECK, FIELD_NAMES, NOTE_TYPE, TAGS

# Card webviews load from the media folder, so a stored `.html` or `.svg` could run script there.
STORABLE_FILENAME = re.compile(r"[^/\\]+\.(jpg|mp3)")
# Past this, JavaScript no longer holds every whole number, so the page can't name such a note.
MAX_SAFE_INTEGER = 2**53 - 1

WORD_NOT_SAVED = "Anki couldn't save your word."
MANAGE_NOTE_TYPES = "Tools › Manage Note Types"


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
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, and whether to allow a "
                "duplicate",
            )
    _refuse_unknown_fields(fields)

    note_type = collection.models.by_name(NOTE_TYPE)
    if note_type is None:
        raise LearnerFacingError(
            HTTPStatus.SERVICE_UNAVAILABLE,
            f"Anki has no note type named “{NOTE_TYPE}”. If you renamed that note type, rename it "
            f"“{NOTE_TYPE}” again in “{MANAGE_NOTE_TYPES}”.",
        )
    deck_id = collection.decks.id_for_name(DECK)
    if deck_id is None:
        raise LearnerFacingError(
            HTTPStatus.SERVICE_UNAVAILABLE,
            f"Anki has no deck named “{DECK}”. If you renamed that deck, rename it “{DECK}” again.",
        )

    note = collection.new_note(note_type)
    _set_fields(note, fields)
    note.tags = list(TAGS)
    # Anki's own check: the first field, against notes of the same note type.
    match note.fields_check():
        case NoteFieldsCheckResult.EMPTY:
            raise LearnerFacingError(HTTPStatus.BAD_REQUEST, "Fill in the word before you add it.")
        case NoteFieldsCheckResult.DUPLICATE if not allow_duplicate:
            raise LearnerFacingError(
                HTTPStatus.CONFLICT, "Your deck already has a word with this Hebrew."
            )
        case NoteFieldsCheckResult.NORMAL | NoteFieldsCheckResult.DUPLICATE:
            pass
        case problem:
            raise _failed_write(WORD_NOT_SAVED, f"fields_check answered {problem}")

    with _failure_as_app_bug(WORD_NOT_SAVED):
        changes = collection.add_note(note, deck_id).changes
    return _answer_with_note(collection, note.id, changes)


def save_note(collection: Collection, note_id_in_path: str, request: object) -> ApiResponse:
    note_id = _parse_note_id(note_id_in_path)
    match request:
        # Python counts a bool as an int.
        case {"fields": fields, "mod": int() | float() as mod, **rest} if (
            not rest and _is_text_by_name(fields) and not isinstance(mod, bool)
        ):
            pass
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, and the mod the note "
                "loaded with",
            )
    _refuse_unknown_fields(fields)
    if not fields:
        raise AppBug(HTTPStatus.BAD_REQUEST, "No fields to save")

    note = _get_note(collection, note_id)
    # Before `mod`, since loading the note again wouldn't bring back a field it lacks.
    _set_fields(note, fields)
    # So an edit made in Anki, or synced in, since the page loaded the note is never overwritten.
    # Reviewing a card leaves `mod` alone.
    if note.mod != mod:
        raise LearnerFacingError(
            HTTPStatus.CONFLICT, "This word changed in Anki since you opened it here."
        )

    with _failure_as_app_bug(WORD_NOT_SAVED):
        changes = collection.update_note(note)
    return _answer_with_note(collection, note.id, changes)


def store_media(collection: Collection, request: object) -> ApiResponse:
    match request:
        case {"filename": str(filename), "data": str(data), **rest} if (
            not rest and STORABLE_FILENAME.fullmatch(filename) and _is_base64(data)
        ):
            pass
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "filename must be a .jpg or .mp3 file name, and data its bytes in base64",
            )
    with _failure_as_app_bug(f"Anki couldn't store {filename}."):
        # With the name taken by different bytes, Anki stores these under a new name.
        stored_filename = collection.media.write_data(filename, base64.b64decode(data))
    return ApiResponse(HTTPStatus.OK, {"filename": stored_filename})


def _is_text_by_name(fields: object) -> TypeGuard[dict[str, str]]:
    # JSON's keys are always strings.
    return isinstance(fields, dict) and all(isinstance(text, str) for text in fields.values())


def _refuse_unknown_fields(fields: dict[str, str]) -> None:
    unknown = [name for name in fields if name not in FIELD_NAMES]
    if unknown:
        raise AppBug(HTTPStatus.BAD_REQUEST, f"Unknown fields: {', '.join(unknown)}")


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
    raise AppBug(HTTPStatus.BAD_REQUEST, "The note id must be a number")


def _set_fields(note: Note, fields: dict[str, str]) -> None:
    """Fills in the note, which nothing has written to Anki yet."""
    missing = [name for name in fields if name not in note]
    # Skipping one would lose what the learner typed there.
    if missing:
        named = " or ".join(f"“{name}”" for name in missing)
        raise LearnerFacingError(
            HTTPStatus.SERVICE_UNAVAILABLE,
            f"Anki's “{NOTE_TYPE}” note type has no field named {named}. If you renamed a field, "
            "rename that field back in Anki. Choose "
            f"“{MANAGE_NOTE_TYPES}”, select “{NOTE_TYPE}” and click “Fields”.",
        )
    for name, text in fields.items():
        note[name] = text


@contextmanager
def _failure_as_app_bug(what_failed: str) -> Generator[None]:
    """Around one call that writes to Anki, and nothing of ours, whose own bugs it would hide."""
    try:
        yield
    # Of any kind, since another add-on's hook can fail the write too.
    except Exception as error:
        raise _failed_write(what_failed, f"{type(error).__name__}: {error}") from error


def _failed_write(what_failed: str, details: str) -> AppBug:
    return AppBug(HTTPStatus.INTERNAL_SERVER_ERROR, f"{what_failed} {details}")


def _get_note(collection: Collection, note_id: int) -> Note:
    try:
        note = collection.get_note(NoteId(note_id))
    except NotFoundError:
        note = None
    note_type = None if note is None else note.note_type()
    # The page can't read the fields of a note of another type.
    if note is None or note_type is None or note_type["name"] != NOTE_TYPE:
        raise LearnerFacingError(
            HTTPStatus.NOT_FOUND,
            "Anki no longer has this word. If you deleted the word by mistake, undo that in Anki's "
            "Edit menu.",
        )
    return note


def _answer_with_note(collection: Collection, note_id: int, changes: OpChanges) -> ApiResponse:
    # Read again, since Anki may not keep a field exactly as it was sent.
    note = _get_note(collection, note_id)
    loaded: LoadedNote = {"noteId": note.id, "mod": note.mod, "fields": dict(note.items())}
    return ApiResponse(HTTPStatus.OK, loaded, changes=changes)
