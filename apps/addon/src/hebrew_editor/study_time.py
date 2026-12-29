"""How long the learner wants to study each day, and the daily limits that Anki needs for that.

A choice sets the limits of our two decks alone, which Anki's Options window calls “This deck”. An
exported deck leaves them out, and importing our deck again keeps them.
*Rejected: changing the limits in a deck's preset, because another deck may share the preset.*
"""

from dataclasses import dataclass
from http import HTTPStatus
from typing import Literal, TypedDict

from anki.collection import Collection
from anki.decks import DeckDict

from .api_response import ApiResponse, AppBug, LearnerFacingError
from .note_type import DECK, WRITING_DECK
from .setup_check import find_problem, has_words

# The least that Anki advises. Anki shows no new cards on a day that reaches the review limit, so
# after a week away, a learner catches up before they meet new cards.
# *Rejected: no limit on reviews, because a backlog is what makes people quit, and because 5 new
# cards a day would take 14 minutes by the end of a year.*
REVIEWS_PER_NEW_CARD = 10


@dataclass(frozen=True)
class DailyLimits:
    new_cards: int
    reviews: int


def _limits(*, new_cards: int, new_writing_cards: int) -> dict[str, DailyLimits]:
    """The limits of each deck. Those of “Hebrew” count the Writing cards too."""
    return {
        deck: DailyLimits(count, count * REVIEWS_PER_NEW_CARD)
        for deck, count in ((DECK, new_cards), (WRITING_DECK, new_writing_cards))
    }


# By the minutes a day that each comes to once the learner has studied for about six months. Before
# then, fewer cards come back, so 5 new cards take 6 minutes in the first month, and 8 in the third.
#
# Measured 2026-12-28 with `simulate_fsrs_review`, Anki's own simulator, run for a year on each deck
# apart: FSRS's default parameters, the retention in `set_up.py`, two learning steps, and new cards
# that never run out. Its counts were multiplied by the mean seconds of my own reviews: 32 for a new
# card's first day, 11 for a Reading or Listening review, and 14 for a Writing one. In month 12, the
# choices take 6, 10, 17 and 21 minutes, and on the longest day of the year, 7, 11, 18 and 23.
STUDY_TIMES = {
    5: _limits(new_cards=3, new_writing_cards=1),
    10: _limits(new_cards=5, new_writing_cards=1),
    15: _limits(new_cards=8, new_writing_cards=2),
    20: _limits(new_cards=10, new_writing_cards=2),
}
# *Rejected: starting on 15 minutes, because a shared deck always has new cards waiting.*
STARTING_LIMITS = STUDY_TIMES[10]


class LimitsOnPage(TypedDict):
    newCards: int
    reviews: int


class ChoiceOnPage(LimitsOnPage):
    minutes: int


class ChoiceInUse(TypedDict):
    kind: Literal["choice"]
    minutes: int


class OwnNumbersInUse(LimitsOnPage):
    """Limits that match no choice, such as ones the learner set in Anki."""

    kind: Literal["ownNumbers"]


class StudyTimeOnPage(TypedDict):
    """`StudyTime` in `apps/editor/src/lib/api/anki.ts`."""

    choices: list[ChoiceOnPage]
    inUse: ChoiceInUse | OwnNumbersInUse


def read_study_time(collection: Collection) -> StudyTimeOnPage | None:
    """The choices, and which one Anki follows, or `None` before there is a deck to study."""
    decks = _our_decks(collection)
    if DECK not in decks:
        return None
    in_use = {name: _limits_in_use(collection, deck) for name, deck in decks.items()}
    minutes = next(
        (
            minutes
            for minutes, limits in STUDY_TIMES.items()
            if all(limits[name] == in_use[name] for name in in_use)
        ),
        None,
    )
    return {
        "choices": [
            {"minutes": minutes, **_on_page(limits[DECK])}
            for minutes, limits in STUDY_TIMES.items()
        ],
        "inUse": {"kind": "ownNumbers", **_on_page(in_use[DECK])}
        if minutes is None
        else {"kind": "choice", "minutes": minutes},
    }


def choose_study_time(collection: Collection, request: object) -> ApiResponse:
    match request:
        case {"minutes": int(minutes), **rest} if not rest and minutes in STUDY_TIMES:
            pass
        case _:
            raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { minutes }, one of the choices")
    decks = _our_decks(collection)
    if DECK not in decks:
        # Which changed since the page read them.
        problem = find_problem(collection)
        raise LearnerFacingError(
            HTTPStatus.SERVICE_UNAVAILABLE,
            f"Your “{DECK}” deck has no words yet. Add a word first, and then choose a time."
            if problem is None
            else problem.message,
        )

    undo_entry = collection.add_custom_undo_entry("Change Study Time")
    for name, deck in decks.items():
        limits = STUDY_TIMES[minutes][name]
        # Limits for “Today only” stay, since they end by themselves.
        collection.decks.update_dict(
            deck | {"newLimit": limits.new_cards, "reviewLimit": limits.reviews}
        )
    return ApiResponse(HTTPStatus.OK, None, changes=collection.merge_undo_entries(undo_entry))


def _our_decks(collection: Collection) -> dict[str, DeckDict]:
    """Our decks, by name. Empty when “Hebrew” is a deck of the learner's own."""
    if find_problem(collection) is not None or not has_words(collection):
        return {}
    decks = {name: collection.decks.by_name(name) for name in (DECK, WRITING_DECK)}
    return {
        name: deck
        for name, deck in decks.items()
        # The learner may have deleted “Writing”. A filtered deck has no daily limits.
        if deck is not None and not collection.decks.is_filtered(deck["id"])
    }


def _limits_in_use(collection: Collection, deck: DeckDict) -> DailyLimits:
    """The deck's limits on an ordinary day: its own, or else its preset's."""
    preset = collection.decks.config_dict_for_deck_id(deck["id"])
    new_cards, reviews = deck["newLimit"], deck["reviewLimit"]
    return DailyLimits(
        new_cards=preset["new"]["perDay"] if new_cards is None else new_cards,
        reviews=preset["rev"]["perDay"] if reviews is None else reviews,
    )


def _on_page(limits: DailyLimits) -> LimitsOnPage:
    return {"newCards": limits.new_cards, "reviews": limits.reviews}
