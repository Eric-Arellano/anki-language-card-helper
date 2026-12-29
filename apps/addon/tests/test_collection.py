import json
import re
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor_dev.paths import (
    ANKI_FIXTURES,
    MEDIA_FIXTURES,
    REPO_ROOT,
    TONE,
)
from hebrew_editor_dev.sandbox.collection import (
    SOUND_TAG,
    NoteEdit,
    Renames,
    edit_notes,
    picture_fixtures,
    rename,
    saved_notes,
    seed_notes,
)

KELEV_ID = NoteId(1751686072898)
IMAGE_SOURCE = re.compile(r'src="([^"]+)"')


def names_in_notes(fixture: str, reference: re.Pattern[str]) -> set[str]:
    return {
        name
        for note in saved_notes(fixture)
        for field in note["fields"].values()
        for name in reference.findall(field["value"])
    }


def test_sample_collection_holds_the_samples(collection: Collection) -> None:
    field_names = json.loads(
        (REPO_ROOT / "tests/fixtures/anki/model-field-names-hebrew.json").read_text(
            encoding="utf-8"
        )
    )
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None
    # The fixture predates the note type's order.
    assert sorted(field["name"] for field in note_type["flds"]) == sorted(field_names)

    note_ids = collection.find_notes('"deck:Hebrew" "note:Hebrew"')
    assert sorted(collection.get_note(note_id)["Word"] for note_id in note_ids) == [
        "גדול",
        "כלב",
        "ללכת",
    ]


def test_sample_collection_holds_every_picture_fixture(collection: Collection) -> None:
    media_folder = Path(collection.media.dir())
    # Listed, not opened by name, so a lowercased name fails on a case-insensitive Mac too.
    assert {path.name for path in media_folder.iterdir()} >= {
        path.name for path in picture_fixtures()
    }

    for path in picture_fixtures():
        assert (media_folder / path.name).read_bytes() == path.read_bytes()


def test_picture_fixtures_hold_every_picture_a_fixture_note_names() -> None:
    pictures = {
        name
        for fixture in ANKI_FIXTURES.glob("notes-info-*.json")
        for name in names_in_notes(fixture.name, IMAGE_SOURCE)
    }

    assert pictures <= {path.name for path in picture_fixtures()}


def test_media_fixtures_readme_lists_each_picture() -> None:
    readme = (MEDIA_FIXTURES / "README.md").read_text(encoding="utf-8")

    for path in picture_fixtures():
        assert f"`{path.name}`" in readme


def test_seed_notes_writes_the_tone_under_each_recording_the_notes_name(
    collection: Collection,
) -> None:
    recordings = names_in_notes("notes-info-bayit.json", SOUND_TAG)
    assert len(recordings) == 5

    seed_notes(collection, "notes-info-bayit.json")

    media_folder = Path(collection.media.dir())
    assert {path.name for path in media_folder.iterdir()} >= recordings
    for filename in recordings:
        assert (media_folder / filename).read_bytes() == TONE.read_bytes()


def test_seed_notes_replaces_an_older_copy_of_a_note(collection: Collection) -> None:
    [saved] = saved_notes("notes-info-lalechet.json")

    assert seed_notes(collection, "notes-info-lalechet.json") == [saved["noteId"]]

    assert collection.find_notes('"Word:ללכת"') == [saved["noteId"]]
    assert dict(collection.get_note(NoteId(saved["noteId"])).items()) == {
        name: field["value"] for name, field in saved["fields"].items()
    }


def test_seed_notes_adds_each_note_under_its_own_id(collection: Collection) -> None:
    saved = saved_notes("notes-info-bayit.json")

    note_ids = seed_notes(collection, "notes-info-bayit.json")

    assert note_ids == [note["noteId"] for note in saved]
    assert sorted(collection.find_notes('"note:Hebrew" "Word:*בית*"')) == sorted(note_ids)
    assert all(collection.get_note(note_id).cards() for note_id in note_ids)
    assert dict(collection.get_note(note_ids[0]).items()) == {
        # The fixture predates this field.
        "Answer pointed": "",
        **{name: field["value"] for name, field in saved[0]["fields"].items()},
    }


def test_seed_notes_refuses_a_field_the_note_type_lacks(collection: Collection) -> None:
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None
    collection.models.rename_field(
        note_type, collection.models.field_map(note_type)["Comments"][1], "Notes"
    )
    collection.models.update_dict(note_type)

    with pytest.raises(ValueError, match=r"Hebrew has no field \['Comments'\]"):
        seed_notes(collection, "notes-info-bayit.json")


@pytest.mark.parametrize(
    ("edit", "message"),
    [
        (NoteEdit(NoteId(1), {"Gender": "f"}), "no note 1"),
        (NoteEdit(KELEV_ID, {"Sex": "f"}), r"no field \['Sex'\]"),
    ],
)
def test_edit_notes_refuses_what_the_collection_lacks(
    collection: Collection, edit: NoteEdit, message: str
) -> None:
    with pytest.raises(ValueError, match=message):
        edit_notes(collection, [edit])


@pytest.mark.parametrize(
    ("renames", "message"),
    [
        (Renames(decks={"Ivrit": "Hebrew class"}), "no deck Ivrit"),
        (Renames(note_types={"Ivrit": "Hebrew vocabulary"}), "no note type Ivrit"),
        (Renames(fields={"Notes": "Comments"}), "Hebrew has no field Notes"),
    ],
)
def test_rename_refuses_what_the_collection_lacks(
    collection: Collection, renames: Renames, message: str
) -> None:
    with pytest.raises(ValueError, match=message):
        rename(collection, renames)
