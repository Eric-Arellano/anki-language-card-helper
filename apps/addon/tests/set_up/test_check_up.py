"""What Settings says about the rest of Anki, and its fixes."""

import json
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.decks import DEFAULT_DECK_CONF_ID

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.set_up.deck_options import DailyLimits, limits_in_use
from hebrew_editor_dev.sandbox.collection import Renames, rename
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import (
    KELEV,
    add,
    add_basic_card,
    answer,
    deck_id,
    everything_in,
    import_deck,
    preset_of,
    schema_time,
)

ALL_WELL = {"fsrsIsOff": False, "decksOnDefault": [], "wordsApart": []}
OUR_DECKS = ("Hebrew", "Hebrew::Writing")


def read(ask: Ask) -> object:
    response = ask("GET", "/api/anki/check-up", b"")
    assert response.status == HTTPStatus.OK
    return response.body


def fix(ask: Ask, name: str) -> ApiResponse:
    return ask("POST", "/api/anki/check-up", json.dumps({"fix": name}).encode())


def put_on_default(collection: Collection, *names: str) -> None:
    for name in names:
        deck = collection.decks.get(deck_id(collection, name))
        assert deck is not None
        collection.decks.set_config_id_for_deck_dict(deck, DEFAULT_DECK_CONF_ID)


def limits(collection: Collection) -> list[DailyLimits]:
    decks = [collection.decks.get(deck_id(collection, name)) for name in OUR_DECKS]
    return [limits_in_use(collection, deck) for deck in decks if deck is not None]


def study_french_then_add_a_word(collection: Collection, ask: Ask) -> None:
    """So the first add leaves FSRS as it was, since turning it on would change French too."""
    answer(collection, add_basic_card(collection, "French"), 4)
    add(ask)


def test_there_is_nothing_to_check_before_the_first_add(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    assert read(ask) is None
    import_deck(collection, tmp_path)
    before = everything_in(collection)

    assert read(ask) is None
    assert fix(ask, "deckOptions") == ApiResponse(HTTPStatus.OK, None)
    assert everything_in(collection) == before


def test_all_is_well_after_the_first_add(collection: Collection, ask: Ask) -> None:
    add(ask)

    assert read(ask) == ALL_WELL


def test_there_is_nothing_to_check_while_anki_cannot_take_a_word(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    rename(collection, Renames(decks={"Hebrew": "Ivrit"}))

    assert read(ask) is None


def test_fsrs_that_the_first_add_left_off_can_be_turned_on(
    collection: Collection, ask: Ask
) -> None:
    study_french_then_add_a_word(collection, ask)
    [french_id] = collection.find_cards("deck:French")
    french, before = collection.get_card(french_id), everything_in(collection)
    schema_before = schema_time(collection)
    assert read(ask) == ALL_WELL | {"fsrsIsOff": True}

    response = fix(ask, "fsrs")

    assert (response.status, response.body) == (HTTPStatus.OK, ALL_WELL)
    assert response.changes is not None and response.changes.study_queues
    assert collection.get_config("fsrs") is True
    studied = collection.get_card(french_id)
    assert studied.memory_state is not None
    assert (studied.due, studied.ivl) == (french.due, french.ivl)
    assert schema_time(collection) == schema_before
    assert collection.undo_status().undo == "Turn On FSRS"
    collection.undo()
    assert everything_in(collection) == before
    # What the learner did before it can still be undone.
    assert collection.undo_status().undo == "Add Note"


def test_fsrs_that_the_learner_turned_off_stays_off(collection: Collection, ask: Ask) -> None:
    study_french_then_add_a_word(collection, ask)
    collection.set_config("fsrs", False)

    assert read(ask) == ALL_WELL
    assert fix(ask, "fsrs") == ApiResponse(HTTPStatus.OK, ALL_WELL)
    assert collection.get_config("fsrs") is False


@pytest.mark.parametrize(
    ("on_default", "shown", "minutes"),
    [
        (["Hebrew"], ["Hebrew"], None),
        (["Hebrew::Writing"], ["Writing"], 20),
        (OUR_DECKS, ["Hebrew", "Writing"], None),
    ],
)
def test_a_deck_on_the_default_preset_gets_our_options_and_keeps_its_limits(
    collection: Collection, ask: Ask, on_default: list[str], shown: list[str], minutes: int | None
) -> None:
    add(ask)
    if minutes is not None:
        ask("POST", "/api/anki/study-time", json.dumps({"minutes": minutes}).encode())
    put_on_default(collection, *on_default)
    before, limits_before = everything_in(collection), limits(collection)
    schema_before = schema_time(collection)
    assert read(ask) == ALL_WELL | {"decksOnDefault": shown}

    response = fix(ask, "deckOptions")

    assert (response.status, response.body) == (HTTPStatus.OK, ALL_WELL)
    assert response.changes is not None and response.changes.deck
    presets = [preset_of(collection, name) for name in OUR_DECKS]
    assert [(each["name"], each["burySiblings"]) for each in presets] == [
        ("Hebrew", (True, True)),
        ("Hebrew Writing", (True, True)),
    ]
    assert limits(collection) == limits_before
    assert schema_time(collection) == schema_before
    assert collection.undo_status().undo == "Change Deck Options"
    collection.undo()
    assert everything_in(collection) == before


def test_the_default_preset_is_no_problem_for_a_deck_with_the_learners_own_cards(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    add_basic_card(collection, "Hebrew")
    put_on_default(collection, *OUR_DECKS)

    assert read(ask) == ALL_WELL


@pytest.mark.parametrize(
    ("name", "left"),
    [("deckOptions", {"fsrsIsOff": True}), ("fsrs", {"decksOnDefault": ["Hebrew"]})],
)
def test_each_fix_leaves_the_other_problem(
    collection: Collection, ask: Ask, name: str, left: dict[str, object]
) -> None:
    study_french_then_add_a_word(collection, ask)
    put_on_default(collection, "Hebrew")

    assert fix(ask, name).body == ALL_WELL | left


def test_words_imported_after_the_learners_first_are_apart(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    add(ask, KELEV)
    import_deck(collection, tmp_path)

    assert read(ask) == ALL_WELL | {"wordsApart": [{"noteType": "Hebrew+", "words": 1}]}

    # An empty one keeps no word from the card helper.
    collection.remove_notes(collection.find_notes('"note:Hebrew+"'))
    assert read(ask) == ALL_WELL


@pytest.mark.parametrize("body", [{"fix": "presets"}, {"fix": "fsrs", "deck": "Hebrew"}])
def test_a_fix_settings_does_not_offer_is_refused(ask: Ask, body: object) -> None:
    assert ask("POST", "/api/anki/check-up", json.dumps(body).encode()) == ApiResponse(
        HTTPStatus.BAD_REQUEST, {"details": "The body must be { fix }, fsrs or deckOptions"}
    )
