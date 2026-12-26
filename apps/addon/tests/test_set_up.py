import json
from collections.abc import Iterator
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.cards import Card, CardId
from anki.collection import Collection
from anki.decks import DeckId
from anki.models import NotetypeDict
from anki.scheduler.v3 import Scheduler

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.note_type import DECK_DESCRIPTION, FIELD_NAMES
from hebrew_editor_dev.sandbox.collection import (
    Renames,
    empty_collection,
    note_type_named,
    rename,
    starter_collection,
)
from hebrew_editor_dev.testing.contract import Ask

# With a variant, so the word makes a card of each kind.
DAG = {
    "Word": "דג",
    "Word pointed": "דָּג",
    "Meanings": "fish",
    "Variant 1 prompt": "fish (plural)",
    "Variant 1 answer": "דָּגִים",
}


@pytest.fixture
def collection(tmp_path: Path) -> Iterator[Collection]:
    """An Anki that holds nothing of ours, which each test may set up as a learner's might be."""
    collection = empty_collection(tmp_path)
    yield collection
    collection.close()


def add(ask: Ask, fields: dict[str, str] = DAG) -> ApiResponse:
    body = json.dumps({"fields": fields, "allowDuplicate": False}).encode()
    return ask("POST", "/api/anki/notes", body)


def read_setup(ask: Ask) -> dict:
    response = ask("GET", "/api/anki/setup", b"")
    assert response.status == HTTPStatus.OK
    assert isinstance(response.body, dict)
    return response.body


def add_basic_card(collection: Collection, deck: str) -> Card:
    note = collection.new_note(note_type_named(collection, "Basic"))
    note["Front"] = "shalom"
    collection.add_note(note, deck_id(collection, deck))
    return note.cards()[0]


def deck_id(collection: Collection, name: str) -> DeckId:
    """The deck's ID, made first if there is none."""
    return DeckId(collection.decks.add_normal_deck_with_name(name).id)


def decks_by_card_type(collection: Collection) -> dict[str, str]:
    [note_id] = collection.find_notes("note:Hebrew")
    return {
        str(card.template()["name"]): collection.decks.name(card.did)
        for card in collection.get_note(note_id).cards()
    }


def preset_of(collection: Collection, deck: str) -> dict:
    preset = collection.decks.config_dict_for_deck_id(deck_id(collection, deck))
    return {
        "name": preset["name"],
        "retention": pytest.approx(preset["desiredRetention"]),
        "newCardsADay": preset["new"]["perDay"],
        "burySiblings": (preset["new"]["bury"], preset["rev"]["bury"]),
    }


def everything_in(collection: Collection) -> dict[str, list]:
    """Every row Anki holds, apart from what opening a collection or an Undo writes."""
    db = collection.db
    assert db is not None
    tables = db.list("select name from sqlite_master where type = 'table' and sql like '%create%'")
    rows = {
        table: db.all(f"select * from {table}")
        for table in tables
        if table not in ("col", "config", "graves", "sqlite_stat1", "sqlite_stat4")
    }
    return rows | {"fsrs": [collection.get_config("fsrs")]}


def schema_time(collection: Collection) -> int:
    assert collection.db is not None
    return collection.db.scalar("select scm from col")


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
        "newCardsADay": 20,
        "burySiblings": (True, True),
    }
    assert preset_of(collection, "Hebrew::Writing") == {
        "name": "Hebrew Writing",
        "retention": 0.85,
        "newCardsADay": 4,
        "burySiblings": (True, True),
    }
    deck = collection.decks.by_name("Hebrew")
    assert deck is not None and deck["desc"] == DECK_DESCRIPTION
    # Open in Anki's list, which shows the subdeck under it.
    assert not deck["collapsed"]
    # So Anki's list of decks shows the new one at once.
    assert response.changes is not None and response.changes.deck and response.changes.note


def test_first_word_makes_the_note_type_the_starter_deck_holds(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    starter_folder = tmp_path / "starter"
    starter_folder.mkdir()
    starter = starter_collection(starter_folder)

    add(ask)

    # What Anki numbers or dates itself, and the deck IDs of each collection.
    differs = {"id", "mod", "usn", "originalId", "did"}

    def comparable(note_type: NotetypeDict) -> dict:
        def without(settings: dict) -> dict:
            return {key: value for key, value in settings.items() if key not in differs}

        return without(note_type) | {
            "flds": [without(field) for field in note_type["flds"]],
            "tmpls": [without(template) for template in note_type["tmpls"]],
        }

    made = comparable(note_type_named(collection, "Hebrew"))
    assert made == comparable(note_type_named(starter, "Hebrew"))
    starter.close()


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


def test_first_word_after_its_deck_was_deleted_makes_the_decks_again(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    # Which deletes the words in it, and leaves the note type naming decks that are gone.
    collection.decks.remove([deck_id(collection, "Hebrew")])
    assert read_setup(ask)["makesDeck"]

    response = add(ask)

    assert response.status == HTTPStatus.OK
    assert decks_by_card_type(collection) == {
        "Reading": "Hebrew",
        "Listening": "Hebrew",
        "Writing": "Hebrew::Writing",
        "Variant 1": "Hebrew::Writing",
    }
    # The preset outlives its deck, and is used again rather than made twice.
    presets = [preset["name"] for preset in collection.decks.all_config()]
    assert sorted(presets) == ["Default", "Hebrew", "Hebrew Writing"]


def test_a_later_word_makes_a_deleted_writing_deck_again(collection: Collection, ask: Ask) -> None:
    add(ask)
    collection.decks.remove([deck_id(collection, "Hebrew::Writing")])
    before = everything_in(collection)

    add(ask, DAG | {"Word": "כלב", "Word pointed": "כֶּלֶב"})

    [note_id] = collection.find_notes("Word:כלב")
    assert {
        str(card.template()["name"]): collection.decks.name(card.did)
        for card in collection.get_note(note_id).cards()
    } == {
        "Reading": "Hebrew",
        "Listening": "Hebrew",
        "Writing": "Hebrew::Writing",
        "Variant 1": "Hebrew::Writing",
    }
    assert preset_of(collection, "Hebrew::Writing")["name"] == "Hebrew Writing"
    collection.undo()
    assert everything_in(collection) == before


def test_a_later_word_keeps_the_deck_a_learner_chose_for_a_card_type(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    note_type = note_type_named(collection, "Hebrew")
    for template in note_type["tmpls"]:
        template["did"] = deck_id(collection, "Everything")
    collection.models.update_dict(note_type)
    collection.decks.remove([deck_id(collection, "Hebrew::Writing")])

    add(ask, {"Word": "כלב", "Word pointed": "כֶּלֶב"})

    [note_id] = collection.find_notes("Word:כלב")
    cards = collection.get_note(note_id).cards()
    assert {collection.decks.name(card.did) for card in cards} == {"Everything"}
    assert collection.decks.id_for_name("Hebrew::Writing") is None


def test_first_word_turns_on_fsrs_when_there_are_no_reviews(
    collection: Collection, ask: Ask
) -> None:
    add(ask)

    assert collection.get_config("fsrs") is True


def test_first_word_leaves_fsrs_unset_when_there_are_reviews(
    collection: Collection, ask: Ask
) -> None:
    card = add_basic_card(collection, "Default")
    card.start_timer()
    collection.sched.answerCard(card, 3)

    add(ask)

    assert collection.get_config("fsrs") is None


def test_first_word_leaves_fsrs_off_when_the_learner_turned_it_off(
    collection: Collection, ask: Ask
) -> None:
    collection.set_config("fsrs", False)

    add(ask)

    assert collection.get_config("fsrs") is False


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
    assert read_setup(ask) == {"fieldOrder": FIELD_NAMES, "makesDeck": True}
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

    assert read_setup(ask) == {
        "fieldOrder": FIELD_NAMES,
        "makesDeck": False,
        "problem": {"message": message},
    }
    fields = {"Word": "כלב"}
    assert add(ask, fields) == ApiResponse(HTTPStatus.SERVICE_UNAVAILABLE, {"message": message})
    assert everything_in(collection) == before


def test_setup_names_a_renamed_field_on_both_sides(collection: Collection, ask: Ask) -> None:
    add(ask)
    rename(collection, Renames(fields={"Notes": "Comments"}))

    assert read_setup(ask)["problem"] == {
        "message": "Anki's “Hebrew” note type has no field named “Notes”. It also has a field "
        "named “Comments” that the card helper doesn't know. If you renamed a field, rename that "
        "field back in Anki. Choose “Tools › Manage Note Types”, select “Hebrew”, and click "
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
    }


def test_setup_says_when_word_is_not_the_first_field(collection: Collection, ask: Ask) -> None:
    add(ask)
    move_word_to_second_field(collection)

    assert read_setup(ask) == {
        "fieldOrder": FIELD_NAMES,
        "makesDeck": False,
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
