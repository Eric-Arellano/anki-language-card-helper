"""The card types a learner may go without, which of them they turned off for new words, and leaving
one out of a word. Anki's own config holds the choice, so it syncs to the learner's other computers.

*Rejected: letting them turn Reading off too, because some card has to stay on.*
"""

from http import HTTPStatus

from anki.cards import Card
from anki.collection import Collection

from .api_response import AppBug

CONFIG_KEY = "hebrewCardHelperCardTypesOff"
# `OPTIONAL_CARD_TYPES` in `packages/anki/src/card-types.ts`.
OPTIONAL_CARD_TYPES = ("Writing", "Listening")


def card_types_off(collection: Collection) -> list[str]:
    saved = collection.get_config(CONFIG_KEY, [])
    return [name for name in OPTIONAL_CARD_TYPES if name in saved]


def turn_card_type(collection: Collection, request: object) -> None:
    match request:
        case {"cardType": str(card_type), "on": bool(on), **rest} if not rest:
            pass
        case _:
            raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { cardType, on }")
    refuse_required_card_types([card_type])
    others = [name for name in card_types_off(collection) if name != card_type]
    # Not undoable, so Undo in Anki still takes back the learner's last word or review.
    collection.set_config(CONFIG_KEY, others if on else [*others, card_type])


def refuse_required_card_types(card_types: list[str]) -> None:
    required = [name for name in card_types if name not in OPTIONAL_CARD_TYPES]
    if required:
        raise AppBug(HTTPStatus.BAD_REQUEST, f"Not optional card types: {', '.join(required)}")


# Suspended rather than deleted, because Anki makes a deleted card again at the word's next save.
# *Rejected: a field that hides the card, because adding the field to the note type asks for a full
# sync, and filling it in later leaves an empty card behind.*
def suspend_card_types(collection: Collection, cards: list[Card], card_types: list[str]) -> bool:
    """Suspends the `cards` whose type is in `card_types`, and answers whether there were any."""
    card_ids = [card.id for card in cards if card.template()["name"] in card_types]
    if not card_ids:
        return False
    collection.sched.suspend_cards(card_ids)
    return True
