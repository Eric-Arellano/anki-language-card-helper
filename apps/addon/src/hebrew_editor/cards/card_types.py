"""The card types a learner may go without: which of them they turned off for new words, turning one
off or on for a word, and turning off or on the cards already in the deck. A tricky form's card is
turned off only for its own word. Anki's own config holds the choice for new words, so it syncs to
the learner's other computers.

*Rejected: letting them turn Reading off too, because some card has to stay on.*
"""

from collections.abc import Sequence
from http import HTTPStatus
from typing import TypedDict

from anki.cards import Card, CardId
from anki.collection import Collection
from anki.consts import QUEUE_TYPE_SUSPENDED

from ..api_response import ApiResponse, AppBug
from ..note_type import NOTE_TYPE
from ..set_up.setup_problem import find_problem

CONFIG_KEY = "hebrewCardHelperCardTypesOff"
# Both are in `packages/anki/src/card-types.ts` too, which a test checks these against.
SETTINGS_CARD_TYPES = ("Writing", "Listening")
TRICKY_FORM_CARD_TYPES = ("Tricky form 1", "Tricky form 2")


class CardCounts(TypedDict):
    """`CardCounts` in `apps/editor/src/lib/api/anki/cards.ts`."""

    # How many cards the learner could turn off.
    on: int
    # How many they could turn on.
    off: int


def card_types_off_for_new_words(collection: Collection) -> list[str]:
    saved = collection.get_config(CONFIG_KEY, [])
    return [name for name in SETTINGS_CARD_TYPES if name in saved]


def turn_card_type_for_new_words(collection: Collection, request: object) -> None:
    card_type, on = _check_turn_request(request)
    others = [name for name in card_types_off_for_new_words(collection) if name != card_type]
    # Not undoable, so Undo in Anki still takes back the learner's last word or review.
    collection.set_config(CONFIG_KEY, others if on else [*others, card_type])


def count_cards_in_deck(collection: Collection) -> dict[str, CardCounts]:
    return {
        name: {
            "on": len(_cards_to_turn(collection, name, on=False)),
            "off": len(_cards_to_turn(collection, name, on=True)),
        }
        for name in SETTINGS_CARD_TYPES
    }


def turn_cards_in_deck(collection: Collection, request: object) -> ApiResponse:
    """Turns every card of one type on or off, and answers with the new counts."""
    card_type, on = _check_turn_request(request)
    card_ids = _cards_to_turn(collection, card_type, on=on)
    if not card_ids:
        return ApiResponse(HTTPStatus.OK, count_cards_in_deck(collection))
    undo_entry = collection.add_custom_undo_entry(f"Turn {'On' if on else 'Off'} {card_type} Cards")
    if on:
        collection.sched.unsuspend_cards(card_ids)
    else:
        collection.sched.suspend_cards(card_ids)
    changes = collection.merge_undo_entries(undo_entry)
    return ApiResponse(HTTPStatus.OK, count_cards_in_deck(collection), changes=changes)


def _cards_to_turn(collection: Collection, card_type: str, *, on: bool) -> Sequence[CardId]:
    # Such as a “Hebrew” note type of the learner's own, whose cards aren't ours to change.
    if find_problem(collection) is not None:
        return []
    # Anki itself suspends a card that the learner keeps failing, and tags its word.
    state = "is:suspended -tag:leech" if on else "-is:suspended"
    return collection.find_cards(f'"note:{NOTE_TYPE}" "card:{card_type}" {state}')


def _check_turn_request(request: object) -> tuple[str, bool]:
    match request:
        case {"cardType": str(card_type), "on": bool(on), **rest} if not rest:
            _refuse_others([card_type], SETTINGS_CARD_TYPES)
            return card_type, on
        case _:
            raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { cardType, on }")


def refuse_required_card_types(card_types: list[str]) -> None:
    """Refuses a card type that a word can't go without."""
    _refuse_others(card_types, (*SETTINGS_CARD_TYPES, *TRICKY_FORM_CARD_TYPES))


def _refuse_others(card_types: list[str], optional: Sequence[str]) -> None:
    required = [name for name in card_types if name not in optional]
    if required:
        raise AppBug(HTTPStatus.BAD_REQUEST, f"Not optional card types: {', '.join(required)}")


# Suspended rather than deleted, because Anki makes a deleted card again at the word's next save.
# *Rejected: a field that hides the card, because adding the field to the note type asks for a full
# sync, and filling it in later leaves an empty card behind.*
def suspend_card_types(collection: Collection, cards: list[Card], card_types: list[str]) -> None:
    collection.sched.suspend_cards(
        [card.id for card in cards if card.template()["name"] in card_types]
    )


def unsuspend_card_types(collection: Collection, cards: list[Card], card_types: list[str]) -> None:
    collection.sched.unsuspend_cards(
        [
            card.id
            for card in cards
            # Anki's call would also bring back a card it buried until tomorrow.
            if card.template()["name"] in card_types and card.queue == QUEUE_TYPE_SUSPENDED
        ]
    )
