"""Adding a note, saving one, and reading which of its cards are on, with the checks that keep the
collection safe. The page can't skip them, and nothing here can delete a note. A save
turns off or on only the word's own cards that the page names. Of any other word, a write changes
only the `Meanings`, as the review showed. The cases in `tests/contract/page-writes.json` are their
spec.
"""

import re
from dataclasses import dataclass
from http import HTTPStatus
from typing import TypedDict

from anki.collection import Collection, OpChanges
from anki.consts import QUEUE_TYPE_SUSPENDED
from anki.errors import NotFoundError
from anki.notes import Note, NoteFieldsCheckResult, NoteId

from ..api_response import ApiResponse, AppBug, LearnerFacingError
from ..cards.card_types import (
    refuse_required_card_types,
    suspend_card_types,
    unsuspend_card_types,
)
from ..note_type import DECK, FIELD_NAMES, NOTE_TYPE, TAGS
from ..request_checks import is_list_of_text, is_text_by_name, refuse_unknown_fields
from ..set_up.first_add import has_added_word, note_added_word
from ..set_up.set_up import set_up
from ..set_up.setup_check import find_fields_problem

# Past this, JavaScript no longer holds every whole number, so the page can't name such a note.
MAX_SAFE_INTEGER = 2**53 - 1

NO_WORD = "Fill in the word before you add it."

OTHER_WORD_CHANGED = (
    "Another word with the same English changed in Anki, so Anki didn't save anything. Try again."
)


class LoadedNote(TypedDict):
    """A note as the page holds it, `LoadedNote` in `apps/editor/src/lib/api/anki/notes.ts`."""

    noteId: int
    mod: int
    fields: dict[str, str]


@dataclass(frozen=True)
class OtherNote:
    """Another word to change along with the one added or saved. Only its `Meanings` may change."""

    note_id: int
    # The note's `mod` when the page found it.
    mod: float
    meanings: str


@dataclass(frozen=True)
class AddRequest:
    fields: dict[str, str]
    allow_duplicate: bool
    card_types_to_suspend: list[str]
    other_notes: list[OtherNote]


@dataclass(frozen=True)
class SaveRequest:
    # Only the fields to change.
    fields: dict[str, str]
    # The note's `mod` when the page loaded it.
    mod: float
    card_types_to_suspend: list[str]
    card_types_to_unsuspend: list[str]
    other_notes: list[OtherNote]


def add_note(collection: Collection, body: object) -> ApiResponse:
    request = _check_add_request(body)
    # Before `set_up`, so refusing a blank word leaves Anki as it was. Anki's own check below needs
    # the note type that `set_up` makes.
    if request.fields.get(FIELD_NAMES[0], "").strip() == "":
        raise LearnerFacingError(HTTPStatus.BAD_REQUEST, NO_WORD)
    other_notes = _with_new_meanings(collection, request.other_notes)

    is_first_add = not has_added_word(collection)
    undo_entry = set_up(collection, collection.tr.actions_add_note(), is_first_add=is_first_add)
    note_type = collection.models.by_name(NOTE_TYPE)
    deck_id = collection.decks.id_for_name(DECK)
    assert note_type is not None and deck_id is not None

    note = collection.new_note(note_type)
    _set_fields(note, request.fields)
    note.tags = list(TAGS)
    # Anki's own check: the first field, against notes of the same note type.
    match note.fields_check():
        # Such as a word of nothing but formatting.
        case NoteFieldsCheckResult.EMPTY:
            raise LearnerFacingError(HTTPStatus.BAD_REQUEST, NO_WORD)
        case NoteFieldsCheckResult.DUPLICATE if not request.allow_duplicate:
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
    suspend_card_types(collection, note.cards(), request.card_types_to_suspend)
    if other_notes:
        collection.update_notes(other_notes)
    # One Undo takes back the word and everything done for it, and Anki's windows hear of a new deck
    # too.
    changes = collection.merge_undo_entries(undo_entry)
    return _answer_with_note(collection, note.id, changes)


def save_note(collection: Collection, note_id_in_path: str, body: object) -> ApiResponse:
    note_id = _parse_note_id(note_id_in_path)
    request = _check_save_request(body)
    # Two writes to one note would undo each other.
    if any(other.note_id == note_id for other in request.other_notes):
        raise AppBug(HTTPStatus.BAD_REQUEST, "otherNotes holds the note to save")

    note = _get_note(collection, note_id)
    # Before `mod`, since loading the note again wouldn't bring back a field it lacks.
    problem = find_fields_problem(note.keys())
    if problem is not None:
        raise LearnerFacingError(HTTPStatus.SERVICE_UNAVAILABLE, problem.message)
    _set_fields(note, request.fields)
    # So an edit made in Anki, or synced in, since the page loaded the note is never overwritten.
    # Reviewing a card leaves `mod` alone.
    if note.mod != request.mod:
        raise LearnerFacingError(
            HTTPStatus.CONFLICT, "This word changed in Anki since you opened it here."
        )

    other_notes = _with_new_meanings(collection, request.other_notes)

    undo_name = collection.tr.actions_update_note()
    undo_entry = set_up(collection, undo_name, is_first_add=False)
    if undo_entry is None and (request.card_types_to_suspend or request.card_types_to_unsuspend):
        # Before the update, which adds no entry of its own when no field changes.
        undo_entry = collection.add_custom_undo_entry(undo_name)
    changes = collection.update_notes([note, *other_notes])
    suspend_card_types(collection, note.cards(), request.card_types_to_suspend)
    unsuspend_card_types(collection, note.cards(), request.card_types_to_unsuspend)
    if undo_entry is not None:
        changes = collection.merge_undo_entries(undo_entry)
    return _answer_with_note(collection, note.id, changes)


def read_word_cards(collection: Collection, note_id_in_path: str) -> dict[str, bool]:
    """Each of the word's cards by its type, and whether it is on, which is to say not suspended."""
    note = _get_note(collection, _parse_note_id(note_id_in_path))
    return {
        str(card.template()["name"]): card.queue != QUEUE_TYPE_SUSPENDED
        for card in sorted(note.cards(), key=lambda card: card.ord)
    }


def _check_add_request(body: object) -> AddRequest:
    match body:
        case {
            "fields": fields,
            "allowDuplicate": bool(allow_duplicate),
            "cardTypesToSuspend": card_types_to_suspend,
            "otherNotes": other_notes,
            **rest,
        } if not rest and is_text_by_name(fields) and is_list_of_text(card_types_to_suspend):
            refuse_unknown_fields(fields)
            refuse_required_card_types(card_types_to_suspend)
            return AddRequest(
                fields, allow_duplicate, card_types_to_suspend, _check_other_notes(other_notes)
            )
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, whether to allow a "
                "duplicate, the card types to suspend, and the other notes to change",
            )


def _check_save_request(body: object) -> SaveRequest:
    match body:
        # Python counts a bool as an int.
        case {
            "fields": fields,
            "mod": int() | float() as mod,
            "cardTypesToSuspend": card_types_to_suspend,
            "cardTypesToUnsuspend": card_types_to_unsuspend,
            "otherNotes": other_notes,
            **rest,
        } if (
            not rest
            and is_text_by_name(fields)
            and not isinstance(mod, bool)
            and is_list_of_text(card_types_to_suspend)
            and is_list_of_text(card_types_to_unsuspend)
        ):
            refuse_unknown_fields(fields)
            refuse_required_card_types([*card_types_to_suspend, *card_types_to_unsuspend])
            if not (fields or card_types_to_suspend or card_types_to_unsuspend):
                raise AppBug(HTTPStatus.BAD_REQUEST, "Nothing to save")
            return SaveRequest(
                fields,
                mod,
                card_types_to_suspend,
                card_types_to_unsuspend,
                _check_other_notes(other_notes),
            )
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, the mod the note loaded "
                "with, the card types to suspend, those to unsuspend, and the other notes to "
                "change",
            )


def _check_other_notes(value: object) -> list[OtherNote]:
    if not isinstance(value, list):
        raise AppBug(HTTPStatus.BAD_REQUEST, "otherNotes must be a list")
    other_notes = [_check_other_note(item) for item in value]
    if len({other.note_id for other in other_notes}) < len(other_notes):
        raise AppBug(HTTPStatus.BAD_REQUEST, "otherNotes holds a note twice")
    return other_notes


def _check_other_note(value: object) -> OtherNote:
    match value:
        case {
            "noteId": int() as note_id,
            "mod": int() | float() as mod,
            "meanings": str(meanings),
            **rest,
        } if (
            not rest
            and not isinstance(note_id, bool)
            and 0 < note_id <= MAX_SAFE_INTEGER
            and not isinstance(mod, bool)
        ):
            return OtherNote(note_id, mod, meanings)
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST, "Each of otherNotes must be { noteId, mod, meanings }"
            )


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


def _with_new_meanings(collection: Collection, other_notes: list[OtherNote]) -> list[Note]:
    """Each note with its new meanings, which nothing has written to Anki yet."""
    notes = []
    for other in other_notes:
        note = _find_note(collection, other.note_id)
        # Its own status, since 409 means a duplicate or a change to the word itself, and here the
        # page can search for the other words again.
        if note is None or note.mod != other.mod:
            raise LearnerFacingError(HTTPStatus.PRECONDITION_FAILED, OTHER_WORD_CHANGED)
        problem = find_fields_problem(note.keys())
        if problem is not None:
            raise LearnerFacingError(HTTPStatus.SERVICE_UNAVAILABLE, problem.message)
        note["Meanings"] = other.meanings
        notes.append(note)
    return notes


def _find_note(collection: Collection, note_id: int) -> Note | None:
    try:
        note = collection.get_note(NoteId(note_id))
    except NotFoundError:
        return None
    note_type = note.note_type()
    # The page can't read the fields of a note of another type.
    return note if note_type is not None and note_type["name"] == NOTE_TYPE else None


def _get_note(collection: Collection, note_id: int) -> Note:
    note = _find_note(collection, note_id)
    if note is None:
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
