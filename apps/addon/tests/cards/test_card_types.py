import json
import re
from http import HTTPStatus

import pytest
from anki.cards import CardId
from anki.collection import Collection

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.cards.card_types import (
    CONFIG_KEY,
    SETTINGS_CARD_TYPES,
    TRICKY_FORM_CARD_TYPES,
)
from hebrew_editor_dev.paths import REPO_ROOT
from hebrew_editor_dev.sandbox.collection import (
    Renames,
    deck_named,
    note_type_named,
    rename,
)
from hebrew_editor_dev.testing.contract import Ask


def card_types_off_for_new_words(ask: Ask) -> object:
    return ask("GET", "/api/anki/card-types-off", b"").body


def turn(ask: Ask, card_type: object, *, on: object, **more: object) -> ApiResponse:
    body = json.dumps({"cardType": card_type, "on": on, **more}).encode()
    return ask("POST", "/api/anki/card-types-off", body)


def cards_in_deck(ask: Ask) -> object:
    return ask("GET", "/api/anki/cards-in-deck", b"").body


def turn_in_deck(ask: Ask, card_type: object, *, on: object, **more: object) -> ApiResponse:
    body = json.dumps({"cardType": card_type, "on": on, **more}).encode()
    return ask("POST", "/api/anki/cards-in-deck", body)


def suspended(collection: Collection) -> set[CardId]:
    return set(collection.find_cards("is:suspended"))


def schema_time(collection: Collection) -> int:
    assert collection.db is not None
    return collection.db.scalar("select scm from col")


@pytest.mark.parametrize(
    ("name", "ours"),
    [
        ("SETTINGS_CARD_TYPES", SETTINGS_CARD_TYPES),
        ("TRICKY_FORM_CARD_TYPES", TRICKY_FORM_CARD_TYPES),
    ],
)
def test_the_optional_card_types_are_the_ones_the_typescript_lists(
    name: str, ours: tuple[str, ...]
) -> None:
    card_types = (REPO_ROOT / "packages/anki/src/card-types.ts").read_text(encoding="utf-8")

    [listed] = re.findall(rf"{name} = \[(.*?)\]", card_types, re.DOTALL)
    assert tuple(re.findall(r"'([^']+)'", listed)) == ours


def test_each_card_type_is_on_until_the_learner_turns_it_off(ask: Ask) -> None:
    assert card_types_off_for_new_words(ask) == []

    assert turn(ask, "Listening", on=False) == ApiResponse(HTTPStatus.OK, None)
    assert card_types_off_for_new_words(ask) == ["Listening"]
    turn(ask, "Listening", on=False)
    turn(ask, "Writing", on=False)
    assert card_types_off_for_new_words(ask) == ["Writing", "Listening"]

    turn(ask, "Listening", on=True)
    assert card_types_off_for_new_words(ask) == ["Writing"]


def test_turning_a_card_type_off_leaves_undo_and_the_schema_alone(
    collection: Collection, ask: Ask
) -> None:
    word = {
        "fields": {"Word": "דג"},
        "allowDuplicate": False,
        "cardTypesToSuspend": [],
        "otherNotes": [],
    }
    ask("POST", "/api/anki/notes", json.dumps(word).encode())
    schema = schema_time(collection)

    turn(ask, "Listening", on=False)

    assert schema_time(collection) == schema
    assert collection.undo_status().undo == "Add Note"
    collection.undo()
    assert collection.find_notes("Word:דג") == []
    assert card_types_off_for_new_words(ask) == ["Listening"]


@pytest.mark.parametrize(
    ("card_type", "on", "details"),
    [
        ("Reading", False, "Not optional card types: Reading"),
        ("Tricky form 1", False, "Not optional card types: Tricky form 1"),
        ("Listening", 0, "The body must be { cardType, on }"),
        (["Listening"], False, "The body must be { cardType, on }"),
    ],
)
def test_a_choice_settings_does_not_offer_is_refused(
    collection: Collection, ask: Ask, card_type: object, on: object, details: str
) -> None:
    assert turn(ask, card_type, on=on) == ApiResponse(HTTPStatus.BAD_REQUEST, {"details": details})
    assert collection.get_config(CONFIG_KEY) is None


def test_a_choice_that_says_more_is_refused(collection: Collection, ask: Ask) -> None:
    response = turn(ask, "Listening", on=False, deck="Hebrew")

    assert response.status == HTTPStatus.BAD_REQUEST
    assert collection.get_config(CONFIG_KEY) is None


# The collection holds three words, each with a card of every type.
ALL_ON = {"Writing": {"on": 3, "off": 0}, "Listening": {"on": 3, "off": 0}}


def test_turning_off_a_type_in_the_deck_suspends_only_its_cards(
    collection: Collection, ask: Ask
) -> None:
    listening = collection.find_cards("card:Listening")
    # One is off already.
    collection.sched.suspend_cards(listening[:1])
    schema = schema_time(collection)
    assert cards_in_deck(ask) == ALL_ON | {"Listening": {"on": 2, "off": 1}}

    response = turn_in_deck(ask, "Listening", on=False)

    all_off = ALL_ON | {"Listening": {"on": 0, "off": 3}}
    assert (response.status, response.body) == (HTTPStatus.OK, all_off)
    assert response.changes is not None and response.changes.study_queues
    assert cards_in_deck(ask) == all_off
    assert suspended(collection) == set(listening)
    assert schema_time(collection) == schema
    # New words follow their own setting.
    assert card_types_off_for_new_words(ask) == []
    assert collection.undo_status().undo == "Turn Off Listening Cards"
    collection.undo()
    assert suspended(collection) == set(listening[:1])


def test_turning_on_a_type_in_the_deck_leaves_a_word_the_learner_keeps_failing(
    collection: Collection, ask: Ask
) -> None:
    cards = collection.find_cards("card:Writing or card:Listening")
    collection.sched.suspend_cards(cards)
    [leech, *_] = collection.find_cards("card:Listening")
    collection.tags.bulk_add([collection.get_card(leech).nid], "leech")
    assert cards_in_deck(ask) == {
        "Writing": {"on": 0, "off": 2},
        "Listening": {"on": 0, "off": 2},
    }

    turn_in_deck(ask, "Listening", on=True)

    assert suspended(collection) == {*collection.find_cards("card:Writing"), leech}
    assert collection.undo_status().undo == "Turn On Listening Cards"
    collection.undo()
    assert suspended(collection) == set(cards)


def test_turning_off_a_type_with_no_cards_left_on_changes_nothing(
    collection: Collection, ask: Ask
) -> None:
    turn_in_deck(ask, "Listening", on=False)
    undo_before = collection.undo_status().last_step

    response = turn_in_deck(ask, "Listening", on=False)

    assert response == ApiResponse(HTTPStatus.OK, ALL_ON | {"Listening": {"on": 0, "off": 3}})
    assert collection.undo_status().last_step == undo_before


def add_listening_card_of_another_note_type(collection: Collection) -> None:
    """In our deck, from a note type of the learner's own."""
    note_type = note_type_named(collection, "Basic")
    note_type["tmpls"][0]["name"] = "Listening"
    collection.models.update_dict(note_type)
    note = collection.new_note(note_type_named(collection, "Basic"))
    note["Front"] = "shalom"
    collection.add_note(note, deck_named(collection, "Hebrew"))


def test_a_card_of_another_note_type_is_left_alone(collection: Collection, ask: Ask) -> None:
    add_listening_card_of_another_note_type(collection)
    assert cards_in_deck(ask) == ALL_ON

    turn_in_deck(ask, "Listening", on=False)

    assert suspended(collection) == set(collection.find_cards("note:Hebrew card:Listening"))


def test_a_hebrew_note_type_of_the_learners_own_is_left_alone(
    collection: Collection, ask: Ask
) -> None:
    add_listening_card_of_another_note_type(collection)
    rename(collection, Renames(note_types={"Hebrew": "Ours"}))
    rename(collection, Renames(note_types={"Basic": "Hebrew"}))
    none = {"on": 0, "off": 0}

    assert cards_in_deck(ask) == {"Writing": none, "Listening": none}
    turn_in_deck(ask, "Listening", on=False)

    assert suspended(collection) == set()


@pytest.mark.parametrize(
    ("card_type", "more", "details"),
    [
        ("Reading", {}, "Not optional card types: Reading"),
        ("Tricky form 1", {}, "Not optional card types: Tricky form 1"),
        ("Listening", {"deck": "Hebrew"}, "The body must be { cardType, on }"),
    ],
)
def test_a_change_to_the_deck_that_settings_does_not_offer_is_refused(
    collection: Collection, ask: Ask, card_type: str, more: dict[str, str], details: str
) -> None:
    response = turn_in_deck(ask, card_type, on=False, **more)

    assert response == ApiResponse(HTTPStatus.BAD_REQUEST, {"details": details})
    assert suspended(collection) == set()
