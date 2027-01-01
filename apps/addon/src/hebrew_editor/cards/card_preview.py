"""The cards a word would make, as Anki renders them from a note it never adds. Nothing here changes
the learner's collection or its media folder."""

from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass
from http import HTTPStatus
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import TypedDict

from anki.collection import Collection
from anki.models import NotetypeDict

from ..api_response import AppBug, LearnerFacingError
from ..note_type import CARD_TEMPLATES, NOTE_TYPE, TAGS
from ..request_checks import is_list_of_text, is_text_by_name, refuse_unknown_fields
from ..set_up.set_up import set_up, with_current_text
from ..set_up.setup_check import find_problem
from .card_renderer import REVIEWER_CSS, render_side


@dataclass(frozen=True)
class PreviewRequest:
    fields: dict[str, str]
    card_types: list[str]


class PreviewedCard(TypedDict):
    cardType: str
    front: str
    back: str


class CardPreview(TypedDict):
    # The reviewer's own rules, then the note type's Styling.
    css: str
    cards: list[PreviewedCard]


def preview_cards(collection: Collection, body: object) -> CardPreview:
    request = _check_request(body)
    # What an add would refuse too.
    problem = find_problem(collection)
    if problem is not None:
        raise LearnerFacingError(HTTPStatus.SERVICE_UNAVAILABLE, problem.message)
    note_type = collection.models.by_name(NOTE_TYPE)
    if note_type is not None:
        return _render(collection, note_type, request)
    with _throwaway_collection() as throwaway:
        note_type = throwaway.models.by_name(NOTE_TYPE)
        assert note_type is not None
        return _render(throwaway, note_type, request)


@contextmanager
def _throwaway_collection() -> Generator[Collection]:
    """A collection that holds our note type, for a learner whose Anki doesn't yet."""
    with TemporaryDirectory() as folder:
        collection = Collection(str(Path(folder) / "collection.anki2"))
        # Closed before its folder goes, since Windows can't delete an open file.
        try:
            set_up(collection, "Set up", is_first_add=True)
            yield collection
        finally:
            collection.close()


def _render(
    collection: Collection, note_type: NotetypeDict, request: PreviewRequest
) -> CardPreview:
    # As the add would leave it, since it brings older templates up to date first.
    current = with_current_text(note_type)
    note = collection.new_note(note_type)
    for name, text in request.fields.items():
        note[name] = text
    note.tags = list(TAGS)

    cards = [
        note.ephemeral_card(template["ord"], custom_note_type=current, custom_template=template)
        for template in current["tmpls"]
        # One that the learner deleted or renamed in Anki is left out.
        if template["name"] in request.card_types
    ]
    return {
        "css": f"{REVIEWER_CSS}{current['css']}",
        "cards": [
            {
                "cardType": current["tmpls"][card.ord]["name"],
                "front": render_side(collection, card, "front"),
                "back": render_side(collection, card, "back"),
            }
            for card in cards
        ],
    }


def _check_request(body: object) -> PreviewRequest:
    match body:
        case {"fields": fields, "cardTypes": card_types, **rest} if (
            not rest and is_text_by_name(fields) and is_list_of_text(card_types)
        ):
            refuse_unknown_fields(fields)
            ours = {template["name"] for template in CARD_TEMPLATES}
            unknown = [name for name in card_types if name not in ours]
            if unknown:
                raise AppBug(HTTPStatus.BAD_REQUEST, f"Unknown card types: {', '.join(unknown)}")
            return PreviewRequest(fields, card_types)
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "The body must hold fields, mapping field names to text, and the card types to "
                "preview",
            )
