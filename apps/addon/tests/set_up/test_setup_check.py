from http import HTTPStatus

import pytest
from anki.collection import Collection

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.first_add import has_added_word
from hebrew_editor.note_type import FIELD_NAMES
from hebrew_editor_dev.sandbox.collection import Renames, note_type_named, rename
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import add, add_basic_card, everything_in, read_setup

THEIR_DECK = (
    "You already have a deck named “Hebrew” in Anki. The card helper makes its own deck with that "
    "name, so rename yours. Click the gear beside your deck, and choose “Rename”. Your cards and "
    "your progress stay the same."
)
THEIR_NOTE_TYPE = (
    "You already have a note type named “Hebrew” in Anki. The card helper makes its own note type "
    "with that name, so rename yours. Choose “Tools › Manage Note Types”, select “Hebrew”, and "
    "click “Rename”. Your cards stay the same."
)


# Anki names decks without regard to case, so “hebrew” takes the name too.
@pytest.mark.parametrize("cards_in", ["Hebrew", "hebrew", "Hebrew::Verbs"])
def test_a_deck_with_cards_of_the_learners_own_is_left_alone(
    collection: Collection, ask: Ask, cards_in: str
) -> None:
    add_basic_card(collection, cards_in)

    assert_refuses(collection, ask, THEIR_DECK)

    rename(collection, Renames(decks={cards_in.split("::")[0]: "My Hebrew class"}))
    assert read_setup(ask) == {"fieldOrder": FIELD_NAMES, "makesDeck": True, "hasAddedWord": False}
    assert add(ask).status == HTTPStatus.OK


def test_an_empty_filtered_deck_is_left_alone(collection: Collection, ask: Ask) -> None:
    collection.decks.new_filtered("Hebrew")

    assert_refuses(collection, ask, THEIR_DECK)


def test_a_note_type_of_the_learners_own_is_left_alone(collection: Collection, ask: Ask) -> None:
    rename(collection, Renames(note_types={"Basic": "Hebrew"}))

    assert_refuses(collection, ask, THEIR_NOTE_TYPE)


# Anki finds a note type without regard to case, so “hebrew” is a rename it hides.
@pytest.mark.parametrize("new_name", ["Ivrit", "hebrew"])
def test_a_renamed_note_type_is_not_made_again(
    collection: Collection, ask: Ask, new_name: str
) -> None:
    add(ask)
    # The learner's words are still in the deck, which mustn't pass for a deck of their own.
    rename(collection, Renames(note_types={"Hebrew": new_name}))

    assert_refuses(
        collection,
        ask,
        f"Anki's “Hebrew” note type is now named “{new_name}”. The card helper finds your words "
        "only under the name “Hebrew”. Choose “Tools › Manage Note Types”, select "
        f"“{new_name}”, click “Rename”, and enter “Hebrew”.",
    )


def test_a_renamed_deck_that_holds_words_is_not_made_again(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    rename(collection, Renames(decks={"Hebrew": "Ivrit"}))

    assert_refuses(
        collection,
        ask,
        "Anki has no deck named “Hebrew”. If you renamed that deck, rename it “Hebrew” again. "
        "Otherwise, click “Create Deck” in Anki, and name the new deck “Hebrew”.",
    )


def assert_refuses(collection: Collection, ask: Ask, message: str) -> None:
    """That the page is told as it opens, and an add is refused and changes nothing."""
    before = everything_in(collection)
    had_added_word = has_added_word(collection)

    assert read_setup(ask) == {
        "fieldOrder": FIELD_NAMES,
        "makesDeck": False,
        "hasAddedWord": had_added_word,
        "problem": {"message": message},
    }
    fields = {"Word": "כלב"}
    assert add(ask, fields) == ApiResponse(HTTPStatus.SERVICE_UNAVAILABLE, {"message": message})
    assert everything_in(collection) == before


def test_setup_names_a_renamed_field_on_both_sides(collection: Collection, ask: Ask) -> None:
    add(ask)
    rename(collection, Renames(fields={"Comments": "Notes"}))

    assert read_setup(ask)["problem"] == {
        "message": "Anki's “Hebrew” note type has no field named “Comments”. It also has a field "
        "named “Notes” that the card helper doesn't know. If you renamed a field, rename that "
        "field back in Anki. Choose “Tools › Manage Note Types”, select “Hebrew”, and click "
        "“Fields”. If you didn't rename a field, click “Get help”.",
        "details": "packages/anki/src/note-type.ts and the Hebrew note type disagree on fields "
        "(missing from Anki: Comments; not in note-type.ts: Notes)",
    }


@pytest.mark.parametrize(
    ("added", "named"),
    [
        (["Notes"], "a field named “Notes”"),
        (["Notes", "Tags"], "fields named “Notes” and “Tags”"),
        (["Notes", "Tags", "Source"], "fields named “Notes”, “Tags”, and “Source”"),
    ],
)
def test_setup_lists_each_field_the_app_does_not_know(
    collection: Collection, ask: Ask, added: list[str], named: str
) -> None:
    add(ask)
    note_type = note_type_named(collection, "Hebrew")
    note_type["flds"] += [collection.models.new_field(name) for name in added]
    collection.models.update_dict(note_type)

    message = read_setup(ask)["problem"]["message"]

    assert message.startswith(
        f"Anki's “Hebrew” note type has {named} that the card helper doesn't know. If you"
    )


def test_setup_follows_ankis_field_order(collection: Collection, ask: Ask) -> None:
    add(ask)
    note_type = note_type_named(collection, "Hebrew")
    word, *others = note_type["flds"]
    note_type["flds"] = [word, *reversed(others)]
    collection.models.update_dict(note_type)

    assert read_setup(ask) == {
        "fieldOrder": [FIELD_NAMES[0], *reversed(FIELD_NAMES[1:])],
        "makesDeck": False,
        "hasAddedWord": True,
    }


def test_setup_says_when_word_is_not_the_first_field(collection: Collection, ask: Ask) -> None:
    add(ask)
    move_word_to_second_field(collection)

    assert read_setup(ask) == {
        "fieldOrder": FIELD_NAMES,
        "makesDeck": False,
        "hasAddedWord": True,
        "problem": {"message": WORD_NOT_FIRST_MESSAGE},
    }


def test_an_add_is_refused_when_word_is_not_the_first_field(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    move_word_to_second_field(collection)
    notes = collection.find_notes("")
    # With the first field filled in, Anki itself would take the note.
    response = add(ask, {"Word": "כלב", "Word pointed": "כֶּלֶב"})

    assert response == ApiResponse(
        HTTPStatus.SERVICE_UNAVAILABLE, {"message": WORD_NOT_FIRST_MESSAGE}
    )
    assert collection.find_notes("") == notes


WORD_NOT_FIRST_MESSAGE = (
    "Anki's “Hebrew” note type must have “Word” as its first field. Choose “Tools › Manage Note "
    "Types”, select “Hebrew”, and click “Fields”. Then select “Word”, click “Reposition”, and "
    "enter 1. Click “Save” to keep the new order."
)


def move_word_to_second_field(collection: Collection) -> None:
    note_type = note_type_named(collection, "Hebrew")
    collection.models.reposition_field(note_type, note_type["flds"][0], 1)
    collection.models.update_dict(note_type)
