"""What the tests in `tests/set_up/` share: adding words as the page does, and reading what Anki
then holds."""

import json
from http import HTTPStatus
from pathlib import Path
from typing import Literal

import pytest
from anki.cards import Card
from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions
from anki.decks import DeckId
from anki.models import NotetypeDict

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.notes.writes import add_note
from hebrew_editor.set_up.first_add import has_added_word
from hebrew_editor_dev.paths import ANKI_FIXTURES
from hebrew_editor_dev.sandbox.collection import (
    empty_collection,
    import_package,
    note_type_named,
)
from hebrew_editor_dev.testing.contract import Ask

# With a tricky form, so the word makes a card of each kind.
DAG = {
    "Word": "דג",
    "Word pointed": "דָּג",
    "Meanings": "fish",
    "Tricky form 1 prompt": "fish (plural)",
    "Tricky form 1 answer": "דָּגִים",
}
KELEV = {"Word": "כלב", "Word pointed": "כֶּלֶב"}


def add(ask: Ask, fields: dict[str, str] = DAG) -> ApiResponse:
    body = json.dumps(
        {"fields": fields, "allowDuplicate": False, "cardTypesToSuspend": [], "otherNotes": []}
    ).encode()
    return ask("POST", "/api/anki/notes", body)


def save(collection: Collection, ask: Ask, fields: dict[str, str]) -> ApiResponse:
    """Saves the only word."""
    [note_id] = collection.find_notes("note:Hebrew")
    body = json.dumps(
        {
            "fields": fields,
            "mod": collection.get_note(note_id).mod,
            "cardTypesToSuspend": [],
            "cardTypesToUnsuspend": [],
            "otherNotes": [],
        }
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


def answer(collection: Collection, card: Card, ease: Literal[1, 2, 3, 4]) -> None:
    card.start_timer()
    collection.sched.answerCard(card, ease)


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


def put_older_version_in(collection: Collection, line_ending: str = "\n") -> None:
    """Gives Tricky form 1 and the Styling the text my Anki had when the fixtures were read."""
    templates = json.loads(
        (ANKI_FIXTURES / "model-templates-hebrew.json").read_text(encoding="utf-8")
    )
    styling = json.loads((ANKI_FIXTURES / "model-styling-hebrew.json").read_text(encoding="utf-8"))
    note_type = note_type_named(collection, "Hebrew")
    tricky_form = template_named(note_type, "Tricky form 1")
    tricky_form["qfmt"] = templates["Tricky form 1"]["Front"].replace("\n", line_ending)
    tricky_form["afmt"] = templates["Tricky form 1"]["Back"].replace("\n", line_ending)
    note_type["css"] = styling["css"].replace("\n", line_ending)
    collection.models.update_dict(note_type)


def template_named(note_type: NotetypeDict, name: str) -> dict:
    return next(template for template in note_type["tmpls"] if template["name"] == name)


def schema_time(collection: Collection) -> int:
    assert collection.db is not None
    return collection.db.scalar("select scm from col")


def export_deck(collection: Collection, package: Path, *, with_presets: bool = False) -> None:
    """As `/he/sharing/` tells the sender to, unless `with_presets`."""
    collection.export_anki_package(
        out_path=str(package),
        options=ExportAnkiPackageOptions(
            with_scheduling=False, with_deck_configs=with_presets, with_media=True, legacy=False
        ),
        limit=DeckIdLimit(deck_id(collection, "Hebrew")),
    )


def import_deck(collection: Collection, tmp_path: Path, *, with_presets: bool = False) -> None:
    """Imports the deck of a learner whose only word is דג."""
    sender_folder = tmp_path / "sender"
    sender_folder.mkdir()
    sender = empty_collection(sender_folder)
    add_note(
        sender, {"fields": DAG, "allowDuplicate": False, "cardTypesToSuspend": [], "otherNotes": []}
    )
    package = tmp_path / "Hebrew.apkg"
    export_deck(sender, package, with_presets=with_presets)
    sender.close()
    import_package(collection, package, with_presets=with_presets)
