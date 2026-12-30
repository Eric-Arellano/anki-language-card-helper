import json
from http import HTTPStatus

import pytest
from anki.collection import Collection

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.card_types import CONFIG_KEY
from hebrew_editor_dev.testing.contract import Ask


def card_types_off(ask: Ask) -> object:
    return ask("GET", "/api/anki/card-types-off", b"").body


def turn(ask: Ask, card_type: object, *, on: object, **more: object) -> ApiResponse:
    body = json.dumps({"cardType": card_type, "on": on, **more}).encode()
    return ask("POST", "/api/anki/card-types-off", body)


def schema_time(collection: Collection) -> int:
    assert collection.db is not None
    return collection.db.scalar("select scm from col")


def test_each_card_type_is_on_until_the_learner_turns_it_off(ask: Ask) -> None:
    assert card_types_off(ask) == []

    assert turn(ask, "Listening", on=False) == ApiResponse(HTTPStatus.OK, None)
    assert card_types_off(ask) == ["Listening"]
    turn(ask, "Listening", on=False)
    turn(ask, "Writing", on=False)
    assert card_types_off(ask) == ["Writing", "Listening"]

    turn(ask, "Listening", on=True)
    assert card_types_off(ask) == ["Writing"]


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
    assert card_types_off(ask) == ["Listening"]


@pytest.mark.parametrize(
    ("card_type", "on", "details"),
    [
        ("Reading", False, "Not optional card types: Reading"),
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
