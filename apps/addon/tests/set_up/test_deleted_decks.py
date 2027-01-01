from http import HTTPStatus

from anki.collection import Collection

from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import (
    DAG,
    KELEV,
    add,
    deck_id,
    decks_by_card_type,
    everything_in,
    preset_of,
    read_setup,
    save,
)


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
        "Tricky form 1": "Hebrew::Writing",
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
        "Tricky form 1": "Hebrew::Writing",
    }
    assert preset_of(collection, "Hebrew::Writing")["name"] == "Hebrew Writing"
    collection.undo()
    assert everything_in(collection) == before


def test_a_save_puts_a_new_card_in_a_deleted_writing_deck_made_again(
    collection: Collection, ask: Ask
) -> None:
    add(ask, KELEV)
    collection.decks.remove([deck_id(collection, "Hebrew::Writing")])

    save(collection, ask, {"Tricky form 1 prompt": "dogs", "Tricky form 1 answer": "כְּלָבִים"})

    # Deleting the deck deleted the word's Writing card with it.
    assert decks_by_card_type(collection) == {
        "Reading": "Hebrew",
        "Listening": "Hebrew",
        "Tricky form 1": "Hebrew::Writing",
    }


def test_a_filtered_deck_named_writing_gets_a_deck_beside_it(
    collection: Collection, ask: Ask
) -> None:
    add(ask, KELEV)
    collection.decks.remove([deck_id(collection, "Hebrew::Writing")])
    collection.decks.new_filtered("Hebrew::Writing")

    add(ask)
    # Which finds that deck, rather than make one more.
    add(ask, {"Word": "ספר"})

    assert {
        (str(card.template()["name"]), collection.decks.name(card.did))
        for card in map(collection.get_card, collection.find_cards("note:Hebrew"))
    } == {
        ("Reading", "Hebrew"),
        ("Listening", "Hebrew"),
        ("Writing", "Hebrew::Writing+"),
        ("Tricky form 1", "Hebrew::Writing+"),
    }
    assert preset_of(collection, "Hebrew::Writing+")["name"] == "Hebrew Writing"
