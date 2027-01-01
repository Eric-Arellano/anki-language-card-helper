"""Whether the rest of Anki suits the learner's cards, which Settings shows with a button for each
fix. It has nothing to say until the learner adds a word, since that add sets Anki up.

Each fix is one Undo, and none changes how many cards a day the learner sees.
*Rejected: one button for every fix, because FSRS changes all the learner's decks, and the other fix
only ours.*
*Rejected: saying any of it while the learner makes a word, because a newcomer doesn't know yet what
it means.*
*Rejected: moving words out of another note type, because that asks the learner for a full sync.
`he/help.md` on the site says how to do it in Anki.*
"""

from http import HTTPStatus
from typing import TypedDict

from anki.collection import Collection

from ..api_response import ApiResponse, AppBug
from ..note_type import DECK, NOTE_TYPE
from .deck_options import give_preset, limits_in_use, turn_on_fsrs
from .first_add import has_added_word
from .set_up import PRESETS, our_decks_on_default
from .setup_check import has_our_fields, our_decks


class WordsApart(TypedDict):
    """Words of ours in a note type where the card helper doesn't look."""

    noteType: str
    words: int


class CheckUpOnPage(TypedDict):
    """`CheckUp` in `apps/editor/src/lib/api/anki/check-up.ts`."""

    # Off, and not because the learner chose that.
    fsrsIsOff: bool
    # Our decks on Anki's Default preset, by the name that Anki's list of decks shows.
    decksOnDefault: list[str]
    wordsApart: list[WordsApart]


def read_check_up(collection: Collection) -> CheckUpOnPage | None:
    """What to fix, or `None` while there is nothing to check."""
    if not has_added_word(collection) or DECK not in our_decks(collection):
        return None
    return {
        "fsrsIsOff": collection.get_config("fsrs") is None,
        "decksOnDefault": [name.split("::")[-1] for name in our_decks_on_default(collection)],
        "wordsApart": _words_apart(collection),
    }


def fix(collection: Collection, request: object) -> ApiResponse:
    """Fix one problem, and answer with what is left. A problem that is already gone, such as one
    the learner fixed in Anki since the page read it, needs no change."""
    match request:
        case {"fix": "fsrs" | "deckOptions" as name, **rest} if not rest:
            pass
        case _:
            raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { fix }, fsrs or deckOptions")
    before = read_check_up(collection)
    if before is None or not before["fsrsIsOff" if name == "fsrs" else "decksOnDefault"]:
        return ApiResponse(HTTPStatus.OK, before)

    if name == "fsrs":
        undo_entry = collection.add_custom_undo_entry("Turn On FSRS")
        turn_on_fsrs(collection)
    else:
        undo_entry = collection.add_custom_undo_entry("Change Deck Options")
        _give_our_options(collection)
    changes = collection.merge_undo_entries(undo_entry)
    return ApiResponse(HTTPStatus.OK, read_check_up(collection), changes=changes)


def _give_our_options(collection: Collection) -> None:
    for name, deck_id in our_decks_on_default(collection).items():
        deck = collection.decks.get(deck_id)
        assert deck is not None
        # As the deck's own, or our preset's would replace the ones it took from Anki's.
        limits = limits_in_use(collection, deck)
        collection.decks.update_dict(
            deck | {"newLimit": limits.new_cards, "reviewLimit": limits.reviews}
        )
        give_preset(collection, deck_id, PRESETS[name])


def _words_apart(collection: Collection) -> list[WordsApart]:
    """Anki makes a note type such as “Hebrew+” when a learner who has made a word imports a deck,
    because the sender's note type isn't the one the learner's Anki made."""
    counts = (
        (note_type["name"], collection.models.use_count(note_type))
        for note_type in collection.models.all()
        if note_type["name"] != NOTE_TYPE and has_our_fields(note_type)
    )
    return [{"noteType": name, "words": count} for name, count in counts if count > 0]
