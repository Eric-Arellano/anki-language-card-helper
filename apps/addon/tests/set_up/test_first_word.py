from http import HTTPStatus

import pytest
from anki.cards import Card, CardId
from anki.collection import Collection
from anki.decks import DEFAULT_DECK_ID
from anki.scheduler.v3 import QueuedCards, Scheduler

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.note_type import DECK_DESCRIPTION
from hebrew_editor_dev.sandbox.collection import note_type_named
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
        "Tricky form 1": "Hebrew::Writing",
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
    templates = note_type_named(collection, "Hebrew")["tmpls"]
    assert {template["bqfmt"] for template in templates} == {"{{Word}}"}
    # So Anki's list of decks shows the new one at once.
    assert response.changes is not None and response.changes.deck and response.changes.note


def test_writing_cards_start_on_the_second_day_while_other_new_cards_wait(
    collection: Collection, ask: Ask
) -> None:
    for number in range(12):
        # Each makes a Reading and a Writing card.
        add(ask, {"Word": f"דג {number}", "Meanings": "fish"})
    collection.decks.select(deck_id(collection, "Hebrew"))
    first_day = new_cards_today(collection)
    assert [str(card.template()["name"]) for card in first_day] == ["Reading"] * 5
    for card in first_day:
        answer(collection, card, 4)

    # Anki counts its days from when the collection was made, and works out today's as it opens.
    collection.crt -= 24 * 60 * 60
    collection.close()
    collection.reopen()

    second_day = [str(card.template()["name"]) for card in new_cards_today(collection)]
    assert sorted(second_day) == ["Reading"] * 4 + ["Writing"]


def new_cards_today(collection: Collection) -> list[Card]:
    assert isinstance(collection.sched, Scheduler)
    # Reading the decks is what makes Anki bring back the cards it buried the day before.
    collection.sched.deck_due_tree()
    return [
        collection.get_card(CardId(queued.card.id))
        for queued in collection.sched.get_queued_cards(fetch_limit=100).cards
        if queued.queue == QueuedCards.NEW
    ]


def test_a_blank_first_word_makes_nothing(collection: Collection, ask: Ask) -> None:
    before = everything_in(collection)

    response = add(ask, {"Word": " ", "Meanings": "fish"})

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


def test_a_refused_add_is_not_noted(collection: Collection, ask: Ask) -> None:
    # Which only Anki's own check refuses, once the deck is made.
    response = add(ask, {"Word": "<b></b>"})

    assert response.status == HTTPStatus.BAD_REQUEST
    assert not read_setup(ask)["hasAddedWord"]


@pytest.mark.parametrize("is_on", [True, False])
def test_first_word_leaves_the_options_that_every_deck_shares(
    collection: Collection, ask: Ask, is_on: bool
) -> None:
    for option in (
        "fsrs",
        "fsrsHealthCheck",
        "applyAllParentLimits",
        "newCardsIgnoreReviewLimit",
    ):
        collection.set_config(option, is_on)
    collection.set_config("cardStateCustomizer", "// my own")

    add(ask)

    options = collection.decks.get_deck_configs_for_update(DEFAULT_DECK_ID)
    assert (
        options.fsrs,
        options.fsrs_health_check,
        options.apply_all_parent_limits,
        options.new_cards_ignore_review_limit,
        options.card_state_customizer,
    ) == (is_on, is_on, is_on, is_on, "// my own")
