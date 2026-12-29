from http import HTTPStatus

import pytest
from anki.cards import CardId
from anki.collection import Collection
from anki.scheduler.v3 import Scheduler

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.note_type import DECK_DESCRIPTION
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import (
    add,
    add_basic_card,
    answer,
    deck_id,
    decks_by_card_type,
    everything_in,
    preset_of,
    read_setup,
    schema_time,
)


def test_first_word_makes_the_decks_and_puts_each_card_in_its_own(
    collection: Collection, ask: Ask
) -> None:
    response = add(ask)

    assert response.status == HTTPStatus.OK
    assert decks_by_card_type(collection) == {
        "Reading": "Hebrew",
        "Listening": "Hebrew",
        "Writing": "Hebrew::Writing",
        "Variant 1": "Hebrew::Writing",
    }
    assert preset_of(collection, "Hebrew") == {
        "name": "Hebrew",
        "retention": 0.9,
        "newCardsADay": 5,
        "reviewsADay": 50,
        "burySiblings": (True, True),
    }
    assert preset_of(collection, "Hebrew::Writing") == {
        "name": "Hebrew Writing",
        "retention": 0.85,
        "newCardsADay": 1,
        "reviewsADay": 10,
        "burySiblings": (True, True),
    }
    deck = collection.decks.by_name("Hebrew")
    assert deck is not None and deck["desc"] == DECK_DESCRIPTION
    # Open in Anki's list, which shows the subdeck under it.
    assert not deck["collapsed"]
    # So Anki's list of decks shows the new one at once.
    assert response.changes is not None and response.changes.deck and response.changes.note


def test_first_word_brings_only_its_reading_card_that_day(collection: Collection, ask: Ask) -> None:
    add(ask)
    collection.decks.select(deck_id(collection, "Hebrew"))

    assert isinstance(collection.sched, Scheduler)
    queued = collection.sched.get_queued_cards(fetch_limit=10).cards
    cards = [collection.get_card(CardId(queued_card.card.id)) for queued_card in queued]

    assert [card.template()["name"] for card in cards] == ["Reading"]


@pytest.mark.parametrize("word", ["", " "])
def test_a_blank_first_word_makes_nothing(collection: Collection, ask: Ask, word: str) -> None:
    before = everything_in(collection)

    response = add(ask, {"Word": word, "Meanings": "fish"})

    assert response == ApiResponse(
        HTTPStatus.BAD_REQUEST, {"message": "Fill in the word before you add it."}
    )
    assert everything_in(collection) == before
    assert collection.undo_status().undo == ""


def test_undo_after_the_first_word_leaves_anki_as_it_was(collection: Collection, ask: Ask) -> None:
    before = everything_in(collection)
    add(ask)
    assert everything_in(collection) != before
    assert collection.undo_status().undo == "Add Note"

    collection.undo()

    assert everything_in(collection) == before


def test_first_word_keeps_what_the_learner_could_already_undo(
    collection: Collection, ask: Ask
) -> None:
    add_basic_card(collection, "Default")
    add(ask)

    collection.undo()

    assert collection.undo_status().undo == "Add Note"
    collection.undo()
    assert collection.find_notes("") == []


def test_first_word_needs_no_full_sync(collection: Collection, ask: Ask) -> None:
    before = schema_time(collection)

    add(ask)

    assert schema_time(collection) == before


def test_second_word_makes_nothing_but_itself(collection: Collection, ask: Ask) -> None:
    add(ask)
    made = everything_in(collection)

    add(ask, {"Word": "כלב", "Word pointed": "כֶּלֶב"})

    now = everything_in(collection)
    assert {table for table in now if now[table] != made[table]} == {"notes", "cards"}


def test_first_word_uses_an_empty_deck_and_keeps_its_options(
    collection: Collection, ask: Ask
) -> None:
    deck_id(collection, "Hebrew")

    add(ask)

    assert preset_of(collection, "Hebrew")["name"] == "Default"
    assert decks_by_card_type(collection)["Writing"] == "Hebrew::Writing"


def test_the_first_add_is_noted_and_one_undo_takes_back_both(
    collection: Collection, ask: Ask
) -> None:
    assert not read_setup(ask)["hasAddedWord"]

    add(ask)

    assert read_setup(ask)["hasAddedWord"]
    collection.undo()
    assert not read_setup(ask)["hasAddedWord"]
    assert collection.find_notes("") == []


def test_a_refused_add_is_not_noted(collection: Collection, ask: Ask) -> None:
    # Which only Anki's own check refuses, once the deck is made.
    response = add(ask, {"Word": "<b></b>"})

    assert response.status == HTTPStatus.BAD_REQUEST
    assert not read_setup(ask)["hasAddedWord"]


def test_first_word_turns_on_fsrs_when_there_are_no_reviews(
    collection: Collection, ask: Ask
) -> None:
    add(ask)

    assert collection.get_config("fsrs") is True


def test_first_word_leaves_fsrs_unset_when_there_are_reviews(
    collection: Collection, ask: Ask
) -> None:
    answer(collection, add_basic_card(collection, "Default"), 3)

    add(ask)

    assert collection.get_config("fsrs") is None


def test_first_word_leaves_fsrs_off_when_the_learner_turned_it_off(
    collection: Collection, ask: Ask
) -> None:
    collection.set_config("fsrs", False)

    add(ask)

    assert collection.get_config("fsrs") is False
