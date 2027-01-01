import json
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions
from anki.decks import DeckDict

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.set_up.study_time import choose_study_time
from hebrew_editor_dev.sandbox.collection import (
    Renames,
    deck_named,
    empty_collection,
    import_package,
    rename,
    sample_collection,
)
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import add_basic_card


def read(ask: Ask) -> dict | None:
    response = ask("GET", "/api/anki/study-time", b"")
    assert response.status == HTTPStatus.OK
    assert response.body is None or isinstance(response.body, dict)
    return response.body


def in_use(ask: Ask) -> dict:
    study_time = read(ask)
    assert study_time is not None
    return study_time["inUse"]


def choose(ask: Ask, minutes: object) -> ApiResponse:
    return ask("POST", "/api/anki/study-time", json.dumps({"minutes": minutes}).encode())


def deck(collection: Collection, name: str) -> DeckDict:
    found = collection.decks.by_name(name)
    assert found is not None
    return found


def change_deck(collection: Collection, name: str, **settings: object) -> None:
    collection.decks.update_dict(deck(collection, name) | settings)


def change_preset(collection: Collection, name: str, *, new_cards: int, reviews: int = 200) -> None:
    preset = collection.decks.config_dict_for_deck_id(deck_named(collection, name))
    preset["new"]["perDay"] = new_cards
    preset["rev"]["perDay"] = reviews
    collection.decks.update_config(preset)


def new_cards_waiting(collection: Collection) -> dict[str, int]:
    """How many new cards Anki would show today, in each deck. “Hebrew” counts the Writing ones."""
    tree = collection.sched.deck_due_tree()
    hebrew = next(node for node in tree.children if node.name == "Hebrew")
    [writing] = hebrew.children
    return {"Hebrew": hebrew.new_count, "Writing": writing.new_count}


def add_words(ask: Ask, count: int) -> None:
    for number in range(count):
        # Each makes a Reading and a Writing card.
        fields = {"Word": f"דג {number}", "Meanings": "fish"}
        body = {
            "fields": fields,
            "allowDuplicate": False,
            "cardTypesToSuspend": [],
            "otherNotes": [],
        }
        assert ask("POST", "/api/anki/notes", json.dumps(body).encode()).status == HTTPStatus.OK


def test_a_new_learner_starts_on_10_minutes(ask: Ask) -> None:
    assert read(ask) == {
        "choices": [
            {"minutes": 5, "newCards": 3, "reviews": 30},
            {"minutes": 10, "newCards": 5, "reviews": 50},
            {"minutes": 15, "newCards": 8, "reviews": 80},
            {"minutes": 20, "newCards": 10, "reviews": 100},
        ],
        "inUse": {"kind": "choice", "minutes": 10},
    }


@pytest.mark.parametrize(
    ("minutes", "waiting"),
    [
        (5, {"Hebrew": 3, "Writing": 1}),
        (10, {"Hebrew": 5, "Writing": 1}),
        (15, {"Hebrew": 8, "Writing": 2}),
        (20, {"Hebrew": 10, "Writing": 2}),
    ],
)
def test_choosing_a_time_changes_how_many_new_cards_anki_shows(
    collection: Collection, ask: Ask, minutes: int, waiting: dict[str, int]
) -> None:
    add_words(ask, 12)

    response = choose(ask, minutes)

    assert (response.status, response.body) == (HTTPStatus.OK, None)
    # So Anki's list of decks shows the new counts at once.
    assert response.changes is not None and response.changes.deck
    assert in_use(ask) == {"kind": "choice", "minutes": minutes}
    assert new_cards_waiting(collection) == waiting


def test_one_undo_takes_back_a_choice(collection: Collection, ask: Ask) -> None:
    add_words(ask, 1)
    before = [deck(collection, name) for name in ("Hebrew", "Hebrew::Writing")]

    choose(ask, 20)

    assert collection.undo_status().undo == "Change Study Time"
    collection.undo()
    after = [deck(collection, name) for name in ("Hebrew", "Hebrew::Writing")]
    assert [limits_on(each) for each in after] == [limits_on(each) for each in before]
    assert in_use(ask) == {"kind": "choice", "minutes": 10}
    # What the learner did before it can still be undone.
    assert collection.undo_status().undo == "Add Note"


def limits_on(deck: DeckDict) -> tuple[int | None, int | None]:
    return deck["newLimit"], deck["reviewLimit"]


def test_a_choice_needs_no_full_sync(collection: Collection, ask: Ask) -> None:
    assert collection.db is not None
    before = collection.db.scalar("select scm from col")

    choose(ask, 20)

    assert collection.db.scalar("select scm from col") == before


def test_a_choice_leaves_presets_and_other_decks_alone(collection: Collection, ask: Ask) -> None:
    collection.decks.add_normal_deck_with_name("French")
    other = deck(collection, "French")
    # Which another deck shares.
    hebrew_preset = collection.decks.config_dict_for_deck_id(deck_named(collection, "Hebrew"))
    collection.decks.set_config_id_for_deck_dict(other, hebrew_preset["id"])
    before = (collection.decks.all_config(), deck(collection, "French"))

    choose(ask, 20)

    assert (collection.decks.all_config(), deck(collection, "French")) == before


def test_numbers_that_match_no_choice_are_the_learners_own_until_they_choose(
    collection: Collection, ask: Ask
) -> None:
    # As the card helper set them before it had these choices.
    change_preset(collection, "Hebrew", new_cards=20)
    change_preset(collection, "Hebrew::Writing", new_cards=4)
    assert in_use(ask) == {"kind": "ownNumbers", "newCards": 20, "reviews": 200}

    choose(ask, 5)

    assert in_use(ask) == {"kind": "choice", "minutes": 5}


@pytest.mark.parametrize("limits", [{"newLimit": 4}, {"reviewLimit": 9}])
def test_a_change_to_writing_alone_matches_no_choice(
    collection: Collection, ask: Ask, limits: dict[str, int]
) -> None:
    change_deck(collection, "Hebrew::Writing", **limits)

    assert in_use(ask) == {"kind": "ownNumbers", "newCards": 5, "reviews": 50}


def test_a_limit_under_this_deck_counts_over_the_presets(collection: Collection, ask: Ask) -> None:
    # Zero is a limit, and not the lack of one.
    change_deck(collection, "Hebrew", newLimit=0)
    assert in_use(ask) == {"kind": "ownNumbers", "newCards": 0, "reviews": 50}

    choose(ask, 10)

    assert in_use(ask) == {"kind": "choice", "minutes": 10}


def test_a_limit_for_today_only_is_neither_shown_nor_changed(
    collection: Collection, ask: Ask
) -> None:
    today = {"limit": 40, "today": collection.sched.today}
    change_deck(collection, "Hebrew", newLimitToday=today)
    assert in_use(ask) == {"kind": "choice", "minutes": 10}

    choose(ask, 5)

    assert deck(collection, "Hebrew")["newLimitToday"] == today


def test_a_choice_works_without_the_writing_deck(collection: Collection, ask: Ask) -> None:
    collection.decks.remove([deck_named(collection, "Hebrew::Writing")])
    assert in_use(ask) == {"kind": "choice", "minutes": 10}

    choose(ask, 20)

    assert in_use(ask) == {"kind": "choice", "minutes": 20}
    assert collection.decks.by_name("Hebrew::Writing") is None


def test_a_choice_leaves_a_filtered_deck_named_writing_alone(
    collection: Collection, ask: Ask
) -> None:
    collection.decks.remove([deck_named(collection, "Hebrew::Writing")])
    collection.decks.new_filtered("Hebrew::Writing")
    before = deck(collection, "Hebrew::Writing")

    choose(ask, 20)

    assert in_use(ask) == {"kind": "choice", "minutes": 20}
    assert deck(collection, "Hebrew::Writing") == before


@pytest.mark.parametrize("with_presets", [False, True])
def test_a_choice_outlasts_importing_the_deck_again(tmp_path: Path, with_presets: bool) -> None:
    folders = [tmp_path / name for name in ("sender", "learner")]
    for folder in folders:
        folder.mkdir()
    sender, learner = sample_collection(folders[0]), empty_collection(folders[1])
    package = tmp_path / "Hebrew.apkg"
    # A limit of the sender's own, which never reaches the learner.
    change_deck(sender, "Hebrew", newLimit=99, reviewLimit=999)
    sender.export_anki_package(
        out_path=str(package),
        options=ExportAnkiPackageOptions(with_deck_configs=with_presets, with_media=False),
        limit=DeckIdLimit(deck_named(sender, "Hebrew")),
    )
    import_package(learner, package, with_presets=with_presets)
    assert limits_on(deck(learner, "Hebrew")) == (None, None)
    choose_study_time(learner, {"minutes": 5})

    import_package(learner, package, with_presets=with_presets)

    assert limits_on(deck(learner, "Hebrew")) == (3, 30)
    sender.close()
    learner.close()


def test_there_is_no_choice_before_the_first_word(collection: Collection, ask: Ask) -> None:
    collection.remove_notes(collection.find_notes(""))

    assert read(ask) is None
    assert choose(ask, 10) == ApiResponse(
        HTTPStatus.SERVICE_UNAVAILABLE,
        {
            "message": "Your “Hebrew” deck has no words yet. Add a word first, and then choose a "
            "time."
        },
    )


def test_a_renamed_deck_is_left_alone(collection: Collection, ask: Ask) -> None:
    rename(collection, Renames(decks={"Hebrew": "Ivrit"}))
    before = deck(collection, "Ivrit")

    assert read(ask) is None
    response = choose(ask, 5)

    assert response.status == HTTPStatus.SERVICE_UNAVAILABLE
    assert isinstance(response.body, dict)
    assert response.body["message"].startswith("Anki has no deck named “Hebrew”.")
    assert deck(collection, "Ivrit") == before


def test_a_deck_and_note_type_of_the_learners_own_are_left_alone(
    collection: Collection, ask: Ask
) -> None:
    rename(collection, Renames(decks={"Hebrew": "Ours"}, note_types={"Hebrew": "Ours"}))
    add_basic_card(collection, "Hebrew")
    rename(collection, Renames(note_types={"Basic": "Hebrew"}))
    before = deck(collection, "Hebrew")

    assert read(ask) is None
    assert choose(ask, 5).status == HTTPStatus.SERVICE_UNAVAILABLE
    assert deck(collection, "Hebrew") == before


@pytest.mark.parametrize(
    "body", [{"minutes": 7}, {"minutes": "10"}, {"minutes": 5, "deck": "Hebrew"}]
)
def test_a_time_settings_does_not_offer_is_refused(ask: Ask, body: object) -> None:
    assert ask("POST", "/api/anki/study-time", json.dumps(body).encode()) == ApiResponse(
        HTTPStatus.BAD_REQUEST, {"details": "The body must be { minutes }, one of the choices"}
    )
    assert in_use(ask) == {"kind": "choice", "minutes": 10}
