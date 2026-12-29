import json
from collections.abc import Iterable, Mapping
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.models import NotetypeDict

from hebrew_editor.note_type import CARD_TEMPLATES, PART_VERSIONS, STYLING
from hebrew_editor.set_up import hash_part
from hebrew_editor.writes import add_note
from hebrew_editor_dev.paths import ANKI_FIXTURES
from hebrew_editor_dev.sandbox.collection import empty_collection, import_package, note_type_named
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import (
    DAG,
    KELEV,
    add,
    deck_id,
    everything_in,
    export_deck,
    save,
    schema_time,
)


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
    add_note(sender, {"fields": DAG, "allowDuplicate": False, "cardTypesToSuspend": []})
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
