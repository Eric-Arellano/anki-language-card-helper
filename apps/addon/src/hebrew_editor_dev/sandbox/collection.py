import json
import re
import shutil
from dataclasses import dataclass, field
from pathlib import Path

from anki.collection import Collection, ImportAnkiPackageOptions, ImportAnkiPackageRequest
from anki.decks import DeckId
from anki.errors import NotFoundError
from anki.models import NotetypeDict
from anki.notes import NoteId

from hebrew_editor.anki_reads import NoteInfo
from hebrew_editor.first_add import note_added_word
from hebrew_editor.note_type import DECK, NOTE_TYPE
from hebrew_editor.set_up import set_up
from hebrew_editor_dev.paths import ANKI_FIXTURES, MEDIA_FIXTURES, TONE

# A noun, an adjective and a verb of mine, whose IDs the contracts and the scenarios name.
SAMPLES = "notes-info-samples.json"
SOUND_TAG = re.compile(r"\[sound:([^\]]+)\]")


class SavedNote(NoteInfo):
    """A note as a `notesInfo` fixture holds it, with the tags the add-on's answer leaves out."""

    tags: list[str]


def sample_collection(folder: Path) -> Collection:
    """A new collection in `folder`, set up as a learner's first word does, holding the samples and
    every picture fixture. The learner has added words before, so the page shows no help for a new
    one."""
    collection = empty_collection(folder)
    set_up(collection, undo_name="Set up")
    seed_notes(collection, SAMPLES)
    note_added_word(collection)
    return collection


def empty_collection(folder: Path) -> Collection:
    """A new collection in `folder`, as a learner's Anki starts, and every picture fixture."""
    collection = Collection(str(folder / "collection.anki2"))
    # All of them, whatever the scenario seeds: a file no note names changes nothing on screen.
    # Copied rather than passed to `write_data`, which lowercases the name. A note names
    # `synagogue.JPG`, as a Mac's case-insensitive folder keeps a name, and on Linux the lowercased
    # file would leave that note's image broken.
    media_folder = Path(collection.media.dir())
    for path in picture_fixtures():
        shutil.copyfile(path, media_folder / path.name)
    return collection


def import_package(collection: Collection, package: Path) -> None:
    collection.import_anki_package(
        ImportAnkiPackageRequest(
            package_path=str(package),
            # With their presets, as `/he/sharing/` tells a learner to import a deck.
            options=ImportAnkiPackageOptions(with_deck_configs=True),
        )
    )
    # As Anki's own windows do after an import, or Python would keep reading the old note types.
    collection.models._clear_cache()


def note_type_named(collection: Collection, name: str) -> NotetypeDict:
    note_type = collection.models.by_name(name)
    if note_type is None:
        raise ValueError(f"the collection has no note type {name}")
    return note_type


def deck_named(collection: Collection, name: str) -> DeckId:
    deck_id = collection.decks.id_for_name(name)
    if deck_id is None:
        raise ValueError(f"the collection has no deck {name}")
    return deck_id


def picture_fixtures() -> list[Path]:
    not_pictures = {MEDIA_FIXTURES / "README.md", TONE}
    return sorted(path for path in MEDIA_FIXTURES.iterdir() if path not in not_pictures)


def seed_notes(collection: Collection, fixture: str) -> list[NoteId]:
    """Put the notes of a `notesInfo` fixture in `tests/fixtures/anki/` into the collection."""
    return [_seed_note(collection, fixture, saved) for saved in saved_notes(fixture)]


def saved_notes(fixture: str) -> list[SavedNote]:
    return json.loads((ANKI_FIXTURES / fixture).read_text(encoding="utf-8"))


def _seed_note(collection: Collection, fixture: str, saved: SavedNote) -> NoteId:
    note_type = note_type_named(collection, saved["modelName"])

    # Two fixtures may hold the same note of mine, as it was at different times. The later one
    # replaces the first, since my Anki never holds two.
    try:
        note = collection.get_note(NoteId(saved["noteId"]))
    except NotFoundError:
        note = collection.new_note(note_type)
    if note.mid != note_type["id"]:
        raise ValueError(f"{fixture}: note {saved['noteId']} has another note type here")

    field_names = note.keys()
    unknown_fields = saved["fields"].keys() - set(field_names)
    if unknown_fields:
        raise ValueError(f"{fixture}: {saved['modelName']} has no field {sorted(unknown_fields)}")
    # A field the fixture predates stays blank.
    for name in field_names:
        note[name] = saved["fields"][name]["value"] if name in saved["fields"] else ""
    note.tags = saved["tags"]
    # Copied for the same reason `empty_collection` copies the pictures.
    for filename in SOUND_TAG.findall(" ".join(note.values())):
        shutil.copyfile(TONE, Path(collection.media.dir()) / filename)

    if note.id:
        collection.update_note(note)
    else:
        collection.add_note(note, deck_named(collection, DECK))
    _give_saved_id_and_mod(collection, note.id, saved)
    return NoteId(saved["noteId"])


def _give_saved_id_and_mod(collection: Collection, note_id: NoteId, saved: SavedNote) -> None:
    # Anki numbers and dates the note by the time now. A save in that same second would leave `mod`
    # as it was, and hide the change from the page.
    assert collection.db is not None
    collection.db.execute(
        "update notes set id = ?, mod = ? where id = ?", saved["noteId"], saved["mod"], note_id
    )
    collection.db.execute("update cards set nid = ? where nid = ?", saved["noteId"], note_id)


@dataclass(frozen=True)
class NoteEdit:
    """What a learner typed into a note's fields in Anki."""

    id: NoteId
    fields: dict[str, str]


def edit_notes(collection: Collection, edits: list[NoteEdit]) -> None:
    """Write each edit's fields into its note, as a learner may in Anki's own editor."""
    for edit in edits:
        try:
            note = collection.get_note(edit.id)
        except NotFoundError:
            raise ValueError(f"the collection has no note {edit.id}") from None
        unknown_fields = edit.fields.keys() - set(note.keys())
        if unknown_fields:
            raise ValueError(f"note {edit.id} has no field {sorted(unknown_fields)}")
        for name, value in edit.fields.items():
            note[name] = value
        collection.update_note(note)


@dataclass(frozen=True)
class Renames:
    """Each old name to its new one: of decks, of note types, and of the fields of `NOTE_TYPE`."""

    decks: dict[str, str] = field(default_factory=dict)
    note_types: dict[str, str] = field(default_factory=dict)
    fields: dict[str, str] = field(default_factory=dict)


def rename(collection: Collection, renames: Renames) -> None:
    """Rename what a learner may rename in Anki, which the editor then can't find."""
    # Fields first, while the note type still has the name they are looked up by.
    if renames.fields:
        note_type = note_type_named(collection, NOTE_TYPE)
        by_name = collection.models.field_map(note_type)
        for old, new in renames.fields.items():
            if old not in by_name:
                raise ValueError(f"{NOTE_TYPE} has no field {old}")
            collection.models.rename_field(note_type, by_name[old][1], new)
        collection.models.update_dict(note_type)
    for old, new in renames.note_types.items():
        note_type = note_type_named(collection, old)
        note_type["name"] = new
        collection.models.update_dict(note_type)
    for old, new in renames.decks.items():
        collection.decks.rename(deck_named(collection, old), new)
