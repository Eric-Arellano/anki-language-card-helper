import json
from collections.abc import Iterable, Iterator, Mapping
from http import HTTPStatus
from pathlib import Path
from typing import Literal

import pytest
from anki.cards import Card, CardId
from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions
from anki.decks import DEFAULT_DECK_CONF_ID, DeckId
from anki.models import NotetypeDict
from anki.scheduler.v3 import Scheduler

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.first_add import has_added_word
from hebrew_editor.note_type import (
    CARD_TEMPLATES,
    DECK_DESCRIPTION,
    FIELD_NAMES,
    PART_VERSIONS,
    STYLING,
)
from hebrew_editor.set_up import hash_part
from hebrew_editor.writes import add_note
from hebrew_editor_dev.paths import ANKI_FIXTURES
from hebrew_editor_dev.sandbox.collection import (
    Renames,
    empty_collection,
    import_package,
    note_type_named,
    rename,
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
KELEV = {"Word": "כלב", "Word pointed": "כֶּלֶב"}


@pytest.fixture
def collection(tmp_path: Path) -> Iterator[Collection]:
    """An Anki that holds nothing of ours, which each test may set up as a learner's might be."""
    collection = empty_collection(tmp_path)
    yield collection
    collection.close()


def add(ask: Ask, fields: dict[str, str] = DAG) -> ApiResponse:
    body = json.dumps({"fields": fields, "allowDuplicate": False, "suspend": []}).encode()
    return ask("POST", "/api/anki/notes", body)


def save(collection: Collection, ask: Ask, fields: dict[str, str]) -> ApiResponse:
    """Saves the only word."""
    [note_id] = collection.find_notes("note:Hebrew")
    body = json.dumps(
        {"fields": fields, "mod": collection.get_note(note_id).mod, "suspend": []}
    ).encode()
    return ask("POST", f"/api/anki/notes/{note_id}", body)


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
        "reviewsADay": preset["rev"]["perDay"],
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
    return rows | {
        "fsrs": [collection.get_config("fsrs")],
        "hasAddedWord": [has_added_word(collection)],
    }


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
    # So Anki's list of decks shows the new one at once.
    assert response.changes is not None and response.changes.deck and response.changes.note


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


def test_a_save_puts_a_new_card_in_a_deleted_writing_deck_made_again(
    collection: Collection, ask: Ask
) -> None:
    add(ask, KELEV)
    collection.decks.remove([deck_id(collection, "Hebrew::Writing")])

    save(collection, ask, {"Variant 1 prompt": "dogs", "Variant 1 answer": "כְּלָבִים"})

    # Deleting the deck deleted the word's Writing card with it.
    assert decks_by_card_type(collection) == {
        "Reading": "Hebrew",
        "Listening": "Hebrew",
        "Variant 1": "Hebrew::Writing",
    }


def put_older_version_in(collection: Collection, line_ending: str = "\n") -> None:
    """Gives Variant 1 and the Styling the text my Anki had when the fixtures were read."""
    templates = json.loads(
        (ANKI_FIXTURES / "model-templates-hebrew.json").read_text(encoding="utf-8")
    )
    styling = json.loads((ANKI_FIXTURES / "model-styling-hebrew.json").read_text(encoding="utf-8"))
    note_type = note_type_named(collection, "Hebrew")
    variant = template_named(note_type, "Variant 1")
    variant["qfmt"] = templates["Variant 1"]["Front"].replace("\n", line_ending)
    variant["afmt"] = templates["Variant 1"]["Back"].replace("\n", line_ending)
    note_type["css"] = styling["css"].replace("\n", line_ending)
    collection.models.update_dict(note_type)


def template_named(note_type: NotetypeDict, name: str) -> dict:
    return next(template for template in note_type["tmpls"] if template["name"] == name)


def texts_in(collection: Collection) -> dict[str, str]:
    note_type = note_type_named(collection, "Hebrew")
    return texts_by_part(note_type["tmpls"], note_type["css"])


def texts_by_part(templates: Iterable[Mapping], styling: str) -> dict[str, str]:
    fronts = {f"{template['name']}.front.html": template["qfmt"] for template in templates}
    backs = {f"{template['name']}.back.html": template["afmt"] for template in templates}
    return fronts | backs | {"styling.css": styling}


CURRENT_TEXTS = texts_by_part(CARD_TEMPLATES, STYLING)


@pytest.mark.parametrize("part", CURRENT_TEXTS)
def test_the_current_text_is_a_recorded_version(part: str) -> None:
    # A failure here means that `hash_part` and `hashPart` disagree, or that a file in `note-type/`
    # changed without `pnpm snapshot-note-type`.
    assert hash_part(CURRENT_TEXTS[part]) in PART_VERSIONS[part]


@pytest.mark.parametrize("line_ending", ["\n", "\r\n"])
@pytest.mark.parametrize("write", ["add", "save"])
def test_a_later_write_updates_older_templates_and_styling(
    collection: Collection, ask: Ask, write: str, line_ending: str
) -> None:
    add(ask)
    put_older_version_in(collection, line_ending)
    assert texts_in(collection) != CURRENT_TEXTS
    before, schema_before = everything_in(collection), schema_time(collection)

    response = add(ask, KELEV) if write == "add" else save(collection, ask, {"Comments": "swims"})

    assert response.status == HTTPStatus.OK
    assert response.changes is not None and response.changes.note and response.changes.notetype
    assert texts_in(collection) == CURRENT_TEXTS
    assert schema_time(collection) == schema_before
    assert collection.undo_status().undo == {"add": "Add Note", "save": "Update Note"}[write]
    collection.undo()
    assert everything_in(collection) == before


def test_a_later_word_leaves_an_edited_template_alone(collection: Collection, ask: Ask) -> None:
    add(ask)
    put_older_version_in(collection)
    note_type = note_type_named(collection, "Hebrew")
    edited = "{{Variant 1 prompt}} ✏️"
    template_named(note_type, "Variant 1")["qfmt"] = edited
    collection.models.update_dict(note_type)

    add(ask, KELEV)

    assert texts_in(collection) == CURRENT_TEXTS | {"Variant 1.front.html": edited}


def test_a_later_word_leaves_a_card_type_of_the_learners_own_alone(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    note_type = note_type_named(collection, "Hebrew")
    template_named(note_type, "Variant 2")["name"] = "Plural"
    collection.models.update_dict(note_type)
    put_older_version_in(collection)
    before = texts_in(collection)

    add(ask, KELEV)

    plural = {part: text for part, text in before.items() if part.startswith("Plural.")}
    assert len(plural) == 2
    assert texts_in(collection).items() >= plural.items()
    assert texts_in(collection)["styling.css"] == STYLING


def test_updating_templates_makes_no_deck_when_the_learner_chose_others(
    collection: Collection, ask: Ask
) -> None:
    add(ask)
    note_type = note_type_named(collection, "Hebrew")
    everything = deck_id(collection, "Everything")
    for template in note_type["tmpls"]:
        template["did"] = everything
    collection.models.update_dict(note_type)
    collection.decks.remove([deck_id(collection, "Hebrew::Writing")])
    put_older_version_in(collection)

    add(ask, KELEV)

    assert texts_in(collection) == CURRENT_TEXTS
    note_type = note_type_named(collection, "Hebrew")
    assert {template["did"] for template in note_type["tmpls"]} == {everything}
    assert collection.decks.id_for_name("Hebrew::Writing") is None


def test_a_later_word_after_importing_a_newer_note_type_goes_in_the_right_decks(
    collection: Collection, ask: Ask, tmp_path: Path
) -> None:
    sender_folder = tmp_path / "sender"
    sender_folder.mkdir()
    sender = empty_collection(sender_folder)
    package = tmp_path / "Hebrew.apkg"
    add_note(sender, {"fields": DAG, "allowDuplicate": False, "suspend": []})
    export_deck(sender, package)
    import_package(collection, package)
    add(ask, KELEV)

    # As a card helper newer than this one would leave it.
    newer_styling = f"{STYLING}\n/* newer */"
    note_type = note_type_named(sender, "Hebrew")
    note_type["css"] = newer_styling
    sender.models.update_dict(note_type)
    assert sender.db is not None
    # Anki compares whole seconds, and this test takes less than one.
    sender.db.execute("update notetypes set mtime_secs = mtime_secs + 60")
    # Which has Anki read that time again.
    sender.close()
    sender.reopen()
    export_deck(sender, package)
    sender.close()
    import_package(collection, package)

    add(ask, DAG | {"Word": "חתול", "Word pointed": "חָתוּל"})

    assert [entry.name for entry in collection.models.all_names_and_ids()].count("Hebrew") == 1
    assert texts_in(collection) == CURRENT_TEXTS | {"styling.css": newer_styling}
    [note_id] = collection.find_notes("Word:חתול")
    assert {
        str(card.template()["name"]): collection.decks.name(card.did)
        for card in collection.get_note(note_id).cards()
    } == {
        "Reading": "Hebrew",
        "Listening": "Hebrew",
        "Writing": "Hebrew::Writing",
        "Variant 1": "Hebrew::Writing",
    }


def test_the_first_add_is_noted_and_one_undo_takes_back_both(
    collection: Collection, ask: Ask
) -> None:
    assert not read_setup(ask)["hasAddedWord"]

    add(ask)

    assert read_setup(ask)["hasAddedWord"]
    collection.undo()
    assert not read_setup(ask)["hasAddedWord"]
    assert collection.find_notes("") == []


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


def test_a_refused_add_is_not_noted(collection: Collection, ask: Ask) -> None:
    # Which only Anki's own check refuses, once the deck is made.
    response = add(ask, {"Word": "<b></b>"})

    assert response.status == HTTPStatus.BAD_REQUEST
    assert not read_setup(ask)["hasAddedWord"]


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


def answer(collection: Collection, card: Card, ease: Literal[1, 2, 3, 4]) -> None:
    card.start_timer()
    collection.sched.answerCard(card, ease)


def import_deck(collection: Collection, tmp_path: Path, *, with_presets: bool = False) -> None:
    """Imports the deck of a learner whose only word is דג."""
    sender_folder = tmp_path / "sender"
    sender_folder.mkdir()
    sender = empty_collection(sender_folder)
    add_note(sender, {"fields": DAG, "allowDuplicate": False, "suspend": []})
    package = tmp_path / "Hebrew.apkg"
    export_deck(sender, package, with_presets=with_presets)
    sender.close()
    import_package(collection, package, with_presets=with_presets)


def export_deck(collection: Collection, package: Path, *, with_presets: bool = False) -> None:
    """As `/he/sharing/` tells the sender to, unless `with_presets`."""
    collection.export_anki_package(
        out_path=str(package),
        options=ExportAnkiPackageOptions(
            with_scheduling=False, with_deck_configs=with_presets, with_media=True, legacy=False
        ),
        limit=DeckIdLimit(deck_id(collection, "Hebrew")),
    )


def test_first_word_turns_on_fsrs_when_there_are_no_reviews(
    collection: Collection, ask: Ask
) -> None:
    add(ask)

    assert collection.get_config("fsrs") is True


def test_first_word_leaves_fsrs_unset_when_there_are_reviews(
    collection: Collection, ask: Ask
) -> None:
    answer(collection, add_basic_card(collection, "Default"), 3)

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
