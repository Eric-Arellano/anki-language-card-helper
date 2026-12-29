from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.decks import DEFAULT_DECK_CONF_ID

from hebrew_editor.writes import add_note
from hebrew_editor_dev.sandbox.collection import empty_collection, import_package
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import (
    DAG,
    KELEV,
    add,
    add_basic_card,
    answer,
    deck_id,
    everything_in,
    export_deck,
    preset_of,
    read_setup,
    save,
    schema_time,
)


def test_a_learner_who_imported_a_deck_has_added_no_word_until_they_add_one(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path, with_presets=True)
    # So nothing is left to set up, and the add has an Undo entry of its own.
    collection.set_config("fsrs", True)
    imported = everything_in(collection)
    assert not read_setup(ask)["hasAddedWord"]

    response = add(ask, KELEV)

    assert response.changes is not None and response.changes.note
    assert read_setup(ask)["hasAddedWord"]
    assert collection.undo_status().undo == "Add Note"
    collection.undo()
    assert everything_in(collection) == imported


def test_the_first_add_gives_our_options_to_a_deck_imported_without_presets(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)
    assert preset_of(collection, "Hebrew")["name"] == "Default"
    assert preset_of(collection, "Hebrew::Writing")["name"] == "Default"
    imported, schema_before = everything_in(collection), schema_time(collection)

    response = add(ask, KELEV)

    assert response.status == HTTPStatus.OK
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
    assert collection.get_config("fsrs") is True
    assert schema_time(collection) == schema_before
    assert collection.undo_status().undo == "Add Note"
    collection.undo()
    assert everything_in(collection) == imported


def test_the_first_add_keeps_the_presets_that_came_with_an_imported_deck(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path, with_presets=True)
    presets = collection.decks.all_config()

    add(ask, KELEV)

    assert collection.decks.all_config() == presets
    assert collection.get_config("fsrs") is True


def test_the_first_add_keeps_a_preset_the_learner_chose_for_an_imported_deck(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)
    deck = collection.decks.get(deck_id(collection, "Hebrew"))
    assert deck is not None
    collection.decks.set_config_id_for_deck_dict(deck, collection.decks.add_config("Slow")["id"])

    add(ask, KELEV)

    assert preset_of(collection, "Hebrew")["name"] == "Slow"
    assert preset_of(collection, "Hebrew::Writing")["name"] == "Hebrew Writing"


@pytest.mark.parametrize(
    ("new_cards", "reviews", "limits", "writing_limits"),
    [
        # Anki's own are 20 and 200, which the learner left alone where a case has them.
        (7, 90, (7, 90), (7, 90)),
        (7, 200, (7, 70), (7, 70)),
        (20, 90, (5, 90), (1, 90)),
        (0, 200, (0, 50), (0, 10)),
    ],
)
def test_the_first_add_keeps_daily_limits_the_learner_changed_on_the_default_preset(
    collection: Collection,
    ask: Ask,
    tmp_path: Path,
    new_cards: int,
    reviews: int,
    limits: tuple[int, int],
    writing_limits: tuple[int, int],
) -> None:
    import_deck(collection, tmp_path)
    default = collection.decks.config_dict_for_deck_id(deck_id(collection, "Hebrew"))
    default["new"]["perDay"] = new_cards
    default["rev"]["perDay"] = reviews
    collection.decks.update_config(default)

    add(ask, KELEV)

    presets = [preset_of(collection, deck) for deck in ("Hebrew", "Hebrew::Writing")]
    assert [(each["name"], each["newCardsADay"], each["reviewsADay"]) for each in presets] == [
        ("Hebrew", *limits),
        ("Hebrew Writing", *writing_limits),
    ]


def test_the_first_add_keeps_the_options_of_an_imported_deck_with_the_learners_own_cards(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)
    add_basic_card(collection, "Hebrew")

    add(ask, KELEV)

    assert preset_of(collection, "Hebrew")["name"] == "Default"
    assert preset_of(collection, "Hebrew::Writing")["name"] == "Default"


def test_a_later_word_leaves_a_deck_the_learner_put_on_the_default_preset(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)
    add(ask, KELEV)
    deck = collection.decks.get(deck_id(collection, "Hebrew"))
    assert deck is not None
    collection.decks.set_config_id_for_deck_dict(deck, DEFAULT_DECK_CONF_ID)

    add(ask, {"Word": "חתול", "Word pointed": "חָתוּל"})

    assert preset_of(collection, "Hebrew")["name"] == "Default"


def test_a_save_before_the_first_add_leaves_an_imported_decks_options(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)

    assert save(collection, ask, {"Comments": "swims"}).status == HTTPStatus.OK

    assert preset_of(collection, "Hebrew")["name"] == "Default"


def test_the_first_add_turns_on_fsrs_after_studying_only_an_imported_deck(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)
    [note_id] = collection.find_notes("note:Hebrew")
    card_id = collection.get_note(note_id).cards()[0].id
    # “Easy”, which gives the card a due date days away.
    answer(collection, collection.get_card(card_id), 4)
    studied, schema_before = everything_in(collection), schema_time(collection)
    card_before = collection.get_card(card_id)
    assert card_before.memory_state is None

    add(ask, KELEV)

    assert collection.get_config("fsrs") is True
    card = collection.get_card(card_id)
    assert card.memory_state is not None
    assert (card.due, card.ivl) == (card_before.due, card_before.ivl)
    assert schema_time(collection) == schema_before
    collection.undo()
    assert everything_in(collection) == studied


def test_the_first_add_after_an_import_leaves_fsrs_unset_when_another_deck_has_reviews(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)
    answer(collection, add_basic_card(collection, "Default"), 3)

    add(ask, KELEV)

    assert collection.get_config("fsrs") is None
    assert preset_of(collection, "Hebrew")["name"] == "Hebrew"


def test_the_first_add_after_an_import_leaves_fsrs_off_when_the_learner_turned_it_off(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    import_deck(collection, tmp_path)
    collection.set_config("fsrs", False)

    add(ask, KELEV)

    assert collection.get_config("fsrs") is False
    assert preset_of(collection, "Hebrew")["name"] == "Hebrew"


def import_deck(collection: Collection, tmp_path: Path, *, with_presets: bool = False) -> None:
    """Imports the deck of a learner whose only word is דג."""
    sender_folder = tmp_path / "sender"
    sender_folder.mkdir()
    sender = empty_collection(sender_folder)
    add_note(sender, {"fields": DAG, "allowDuplicate": False, "cardTypesToSuspend": []})
    package = tmp_path / "Hebrew.apkg"
    export_deck(sender, package, with_presets=with_presets)
    sender.close()
    import_package(collection, package, with_presets=with_presets)
