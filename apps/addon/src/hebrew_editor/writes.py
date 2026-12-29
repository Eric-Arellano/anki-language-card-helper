"""Adding a note, saving one and storing its media, with the checks that keep the collection safe.
The page can't skip them, and nothing here can delete a note. The cases in
`tests/contract/page-writes.json` are their spec.
"""

import base64
import re
from http import HTTPStatus
from typing import TypedDict, TypeGuard

from anki.cards import Card
from anki.collection import Collection, OpChanges
from anki.errors import NotFoundError
from anki.notes import Note, NoteFieldsCheckResult, NoteId

from .api_response import ApiResponse, AppBug, LearnerFacingError
from .card_types import refuse_required_card_types
from .first_add import has_added_word, note_added_word
from .note_type import DECK, FIELD_NAMES, NOTE_TYPE, TAGS
from .set_up import set_up
from .setup_check import find_fields_problem

# Card webviews load from the media folder, so a stored `.html` or `.svg` could run script there.
STORABLE_FILENAME = re.compile(r"[^/\\]+\.(jpg|mp3)")
# Past this, JavaScript no longer holds every whole number, so the page can't name such a note.
MAX_SAFE_INTEGER = 2**53 - 1

NO_WORD = "Fill in the word before you add it."


class LoadedNote(TypedDict):
    """A note as the page holds it, `LoadedNote` in `apps/editor/src/lib/api/anki.ts`."""

    noteId: int
    mod: int
    fields: dict[str, str]


class StoredMedia(TypedDict):
    filename: str


def add_note(collection: Collection, request: object) -> ApiResponse:
    match request:
        case {
            "fields": fields,
            "allowDuplicate": bool(allow_duplicate),
            "suspend": suspend,
            **rest,
        } if not rest and _is_text_by_name(fields) and _is_list_of_text(suspend):
            pass
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, whether to allow a "
                "duplicate, and the card types to suspend",
            )
    _refuse_unknown_fields(fields)
    refuse_required_card_types(suspend)

    # Before `set_up`, so refusing a blank word leaves Anki as it was. Anki's own check below needs
    # the note type that `set_up` makes.
    if fields.get(FIELD_NAMES[0], "").strip() == "":
        raise LearnerFacingError(HTTPStatus.BAD_REQUEST, NO_WORD)

    is_first_add = not has_added_word(collection)
    undo_entry = set_up(collection, collection.tr.actions_add_note(), is_first_add=is_first_add)
    note_type = collection.models.by_name(NOTE_TYPE)
    deck_id = collection.decks.id_for_name(DECK)
    assert note_type is not None and deck_id is not None

    note = collection.new_note(note_type)
    _set_fields(note, fields)
    note.tags = list(TAGS)
    # Anki's own check: the first field, against notes of the same note type.
    match note.fields_check():
        # Such as a word of nothing but formatting.
        case NoteFieldsCheckResult.EMPTY:
            raise LearnerFacingError(HTTPStatus.BAD_REQUEST, NO_WORD)
        case NoteFieldsCheckResult.DUPLICATE if not allow_duplicate:
            raise LearnerFacingError(
                HTTPStatus.CONFLICT, "Your deck already has a word with this Hebrew."
            )
        case NoteFieldsCheckResult.NORMAL | NoteFieldsCheckResult.DUPLICATE:
            pass
        case problem:
            raise AppBug(
                HTTPStatus.INTERNAL_SERVER_ERROR, f"Anki's fields_check answered {problem}"
            )

    collection.add_note(note, deck_id)
    # Often `set_up` had nothing to do, so the word's own entry holds the rest.
    undo_entry = undo_entry or collection.undo_status().last_step
    if is_first_add:
        note_added_word(collection)
    _suspend_card_types(collection, note.cards(), suspend)
    # One Undo takes back the word and everything done for it, and Anki's windows hear of a new deck
    # too.
    changes = collection.merge_undo_entries(undo_entry)
    return _answer_with_note(collection, note.id, changes)


def save_note(collection: Collection, note_id_in_path: str, request: object) -> ApiResponse:
    note_id = _parse_note_id(note_id_in_path)
    match request:
        # Python counts a bool as an int.
        case {
            "fields": fields,
            "mod": int() | float() as mod,
            "suspend": suspend,
            **rest,
        } if (
            not rest
            and _is_text_by_name(fields)
            and not isinstance(mod, bool)
            and _is_list_of_text(suspend)
        ):
            pass
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, the mod the note loaded "
                "with, and the card types to suspend",
            )
    _refuse_unknown_fields(fields)
    refuse_required_card_types(suspend)
    if not fields:
        raise AppBug(HTTPStatus.BAD_REQUEST, "No fields to save")

    note = _get_note(collection, note_id)
    # Before `mod`, since loading the note again wouldn't bring back a field it lacks.
    problem = find_fields_problem(note.keys())
    if problem is not None:
        raise LearnerFacingError(HTTPStatus.SERVICE_UNAVAILABLE, problem.message)
    _set_fields(note, fields)
    # So an edit made in Anki, or synced in, since the page loaded the note is never overwritten.
    # Reviewing a card leaves `mod` alone.
    if note.mod != mod:
        raise LearnerFacingError(
            HTTPStatus.CONFLICT, "This word changed in Anki since you opened it here."
        )

    card_ids_before = note.card_ids()
    undo_entry = set_up(collection, collection.tr.actions_update_note(), is_first_add=False)
    changes = collection.update_note(note)
    update_step = collection.undo_status().last_step
    # Never a card the word already had, which the learner may be studying.
    cards_made = [card for card in note.cards() if card.id not in card_ids_before]
    if _suspend_card_types(collection, cards_made, suspend):
        undo_entry = undo_entry or update_step
    if undo_entry is not None:
        changes = collection.merge_undo_entries(undo_entry)
    return _answer_with_note(collection, note.id, changes)


def store_media(collection: Collection, request: object) -> StoredMedia:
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
    # With the name taken by different bytes, Anki stores these under a new name.
    stored_filename = collection.media.write_data(filename, base64.b64decode(data))
    return {"filename": stored_filename}


def _is_text_by_name(fields: object) -> TypeGuard[dict[str, str]]:
    # JSON's keys are always strings.
    return isinstance(fields, dict) and all(isinstance(text, str) for text in fields.values())


def _is_list_of_text(value: object) -> TypeGuard[list[str]]:
    return isinstance(value, list) and all(isinstance(text, str) for text in value)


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
    for name, text in fields.items():
        note[name] = text


# Suspended rather than deleted, because Anki makes a deleted card again at the word's next save.
# *Rejected: a field that hides the card, because adding the field to the note type asks for a full
# sync, and filling it in later leaves an empty card behind.*
def _suspend_card_types(collection: Collection, cards: list[Card], card_types: list[str]) -> bool:
    """Suspends the `cards` whose type is in `card_types`, and answers whether there were any."""
    card_ids = [card.id for card in cards if card.template()["name"] in card_types]
    if not card_ids:
        return False
    collection.sched.suspend_cards(card_ids)
    return True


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
