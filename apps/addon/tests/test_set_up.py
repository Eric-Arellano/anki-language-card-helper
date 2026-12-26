import json
from http import HTTPStatus

import pytest
from anki.collection import Collection

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.note_type import FIELD_NAMES
from hebrew_editor_dev.sandbox.collection import Renames, note_type_named, rename
from hebrew_editor_dev.testing.contract import Ask


def read_setup(ask: Ask) -> dict:
    response = ask("GET", "/api/anki/setup", b"")
    assert response.status == HTTPStatus.OK
    assert isinstance(response.body, dict)
    return response.body


def test_setup_names_the_deck_first_when_the_note_type_is_missing_too(
    collection: Collection, ask: Ask
) -> None:
    rename(collection, Renames(decks={"Hebrew": "Ivrit"}, note_types={"Hebrew": "Ivrit"}))

    assert read_setup(ask) == {
        "fieldOrder": FIELD_NAMES,
        "problem": {
            "message": "Anki has no deck named “Hebrew”. If you renamed that deck, rename it "
            "“Hebrew” again. Otherwise, import the Hebrew starter deck into Anki.",
        },
    }


def test_setup_names_a_missing_note_type(collection: Collection, ask: Ask) -> None:
    rename(collection, Renames(note_types={"Hebrew": "Ivrit"}))

    assert read_setup(ask) == {
        "fieldOrder": FIELD_NAMES,
        "problem": {
            "message": "Anki has no note type named “Hebrew”. If you renamed that note type, "
            "rename it “Hebrew” again in “Tools › Manage Note Types”. Otherwise, import the Hebrew "
            "starter deck into Anki.",
        },
    }


def test_setup_names_a_renamed_field_on_both_sides(collection: Collection, ask: Ask) -> None:
    rename(collection, Renames(fields={"Notes": "Comments"}))

    assert read_setup(ask)["problem"] == {
        "message": "Anki's “Hebrew” note type has no field named “Notes”. It also has a field "
        "named “Comments” that the card helper doesn't know. If you renamed a field, rename that "
        "field back in Anki. Choose “Tools › Manage Note Types”, select “Hebrew” and click "
        "“Fields”. If you didn't rename a field, click “Get help”.",
        "details": "packages/anki/src/note-type.ts and the Hebrew note type disagree on fields "
        "(missing from Anki: Notes; not in note-type.ts: Comments)",
    }


@pytest.mark.parametrize(
    ("added", "named"),
    [
        (["Comments"], "a field named “Comments”"),
        (["Comments", "Tags"], "fields named “Comments” and “Tags”"),
        (["Comments", "Tags", "Source"], "fields named “Comments”, “Tags”, and “Source”"),
    ],
)
def test_setup_lists_each_field_the_app_does_not_know(
    collection: Collection, ask: Ask, added: list[str], named: str
) -> None:
    note_type = note_type_named(collection, "Hebrew")
    note_type["flds"] += [collection.models.new_field(name) for name in added]
    collection.models.update_dict(note_type)

    message = read_setup(ask)["problem"]["message"]

    assert message.startswith(
        f"Anki's “Hebrew” note type has {named} that the card helper doesn't know. If you"
    )


def test_setup_follows_ankis_field_order(collection: Collection, ask: Ask) -> None:
    note_type = note_type_named(collection, "Hebrew")
    word, *others = note_type["flds"]
    note_type["flds"] = [word, *reversed(others)]
    collection.models.update_dict(note_type)

    assert read_setup(ask) == {"fieldOrder": [FIELD_NAMES[0], *reversed(FIELD_NAMES[1:])]}


def test_setup_says_when_word_is_not_the_first_field(collection: Collection, ask: Ask) -> None:
    move_word_to_second_field(collection)

    assert read_setup(ask) == {
        "fieldOrder": FIELD_NAMES,
        "problem": {"message": WORD_NOT_FIRST_MESSAGE},
    }


def test_an_add_is_refused_when_word_is_not_the_first_field(
    collection: Collection, ask: Ask
) -> None:
    move_word_to_second_field(collection)
    notes = collection.find_notes("")
    # With the first field filled in, Anki itself would take the note.
    fields = {"Word": "דג", "Word pointed": "דָּג"}
    body = json.dumps({"fields": fields, "allowDuplicate": False}).encode()

    response = ask("POST", "/api/anki/notes", body)

    assert response == ApiResponse(
        HTTPStatus.SERVICE_UNAVAILABLE, {"message": WORD_NOT_FIRST_MESSAGE}
    )
    assert collection.find_notes("") == notes


WORD_NOT_FIRST_MESSAGE = (
    "Anki's “Hebrew” note type must have “Word” as its first field. Choose “Tools › Manage Note "
    "Types”, select “Hebrew” and click “Fields”. Then select “Word”, click “Reposition” and "
    "enter 1. Click “Save” to keep the new order."
)


def move_word_to_second_field(collection: Collection) -> None:
    note_type = note_type_named(collection, "Hebrew")
    collection.models.reposition_field(note_type, note_type["flds"][0], 1)
    collection.models.update_dict(note_type)
