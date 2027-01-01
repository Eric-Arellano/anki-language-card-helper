"""The requests to add a note and to save one, with the checks of their shape. `writes.py` carries
them out, and the cases in `tests/contract/page-writes.json` are the spec of both files.
"""

import re
from dataclasses import dataclass
from http import HTTPStatus

from ..api_response import AppBug
from ..cards.card_types import refuse_required_card_types
from ..request_checks import is_list_of_text, is_number, is_text_by_name, refuse_unknown_fields

# Past this, JavaScript no longer holds every whole number, so the page can't name such a note.
MAX_SAFE_INTEGER = 2**53 - 1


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


def check_add_request(body: object) -> AddRequest:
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


def check_save_request(body: object) -> SaveRequest:
    match body:
        case {
            "fields": fields,
            "mod": mod,
            "cardTypesToSuspend": card_types_to_suspend,
            "cardTypesToUnsuspend": card_types_to_unsuspend,
            "otherNotes": other_notes,
            **rest,
        } if (
            not rest
            and is_text_by_name(fields)
            and is_number(mod)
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


def parse_note_id(note_id_in_path: str) -> int:
    # The length first, because Python refuses to parse a number thousands of digits long.
    if re.fullmatch(r"[1-9][0-9]{0,15}", note_id_in_path):
        note_id = int(note_id_in_path)
        if note_id <= MAX_SAFE_INTEGER:
            return note_id
    raise AppBug(HTTPStatus.BAD_REQUEST, "The note id must be a number")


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
            "noteId": note_id,
            "mod": mod,
            "meanings": str(meanings),
            **rest,
        } if (
            not rest
            and is_number(note_id)
            and isinstance(note_id, int)
            and 0 < note_id <= MAX_SAFE_INTEGER
            and is_number(mod)
        ):
            return OtherNote(note_id, mod, meanings)
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST, "Each of otherNotes must be { noteId, mod, meanings }"
            )
