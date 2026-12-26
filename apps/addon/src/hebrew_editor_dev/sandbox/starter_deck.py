"""`just rebuild-starter-deck`: rewrites `starter-deck/Hebrew.apkg` with the card templates and
Styling of `pnpm snapshot-note-type`, and the fields and the deck's description of
`hebrew_editor/note_type.py`, so the deck learners import matches the repo. The notes and presets
stay as the deck holds them."""

import argparse
import re
import shutil
import tempfile
from pathlib import Path

from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions
from anki.decks import DeckId
from anki.models import NotetypeDict

from hebrew_editor.note_type import DECK, DECK_DESCRIPTION, FIELD_NAMES, FIELDS, NOTE_TYPE
from hebrew_editor_dev.paths import MEDIA_FIXTURES, REPO_ROOT, STARTER_DECK
from hebrew_editor_dev.sandbox.collection import import_package

SNAPSHOT = REPO_ROOT / "packages" / "anki" / "src" / "note-type"
IMAGE_SOURCE = re.compile(r'<img[^>]*\bsrc="([^"]+)"')


def snapshot_part(file: str) -> str:
    # `newline=""`, since the snapshot is a byte-exact copy of what Anki stores.
    return (SNAPSHOT / file).read_text(encoding="utf-8", newline="")


def apply_snapshot(collection: Collection) -> None:
    note_type = _note_type(collection)
    card_types = {template["name"] for template in note_type["tmpls"]}
    snapshot_card_types = {
        path.name.removesuffix(".front.html") for path in SNAPSHOT.glob("*.front.html")
    }
    # Adding or removing a card type changes the schema, which makes Anki ask the learner for a
    # full sync, so the deck only ever gains one by hand.
    if card_types != snapshot_card_types:
        raise ValueError(
            f"{NOTE_TYPE}'s card types {sorted(card_types)} aren't the snapshot's "
            f"{sorted(snapshot_card_types)}. Add or remove the card type in Anki by hand."
        )
    for template in note_type["tmpls"]:
        template["qfmt"] = snapshot_part(f"{template['name']}.front.html")
        template["afmt"] = snapshot_part(f"{template['name']}.back.html")
    note_type["css"] = snapshot_part("styling.css")
    # Also makes the cards a template now has text for, like the Listening card of a note with no
    # recording once Listening speaks the word.
    collection.models.update_dict(note_type)


def apply_fields(collection: Collection) -> None:
    """Give the note type's fields the repo's order, directions, descriptions and collapsing."""
    note_type = _note_type(collection)
    by_name = {field["name"]: field for field in note_type["flds"]}
    # Anki would drop a field left out of the list, along with what every note holds in it.
    if by_name.keys() != set(FIELD_NAMES):
        raise ValueError(
            f"{NOTE_TYPE}'s fields {sorted(by_name)} aren't note-type.ts's {sorted(FIELD_NAMES)}. "
            "Add, remove or rename the field in Anki by hand."
        )
    # Anki moves each note's values along, since a field keeps its old `ord` until it's saved.
    note_type["flds"] = [by_name[field["name"]] | field for field in FIELDS]
    collection.models.update_dict(note_type)


def describe_deck(collection: Collection, deck_id: DeckId) -> None:
    deck = collection.decks.get(deck_id)
    assert deck is not None
    deck["desc"] = DECK_DESCRIPTION
    collection.decks.update_dict(deck)


def rebuild(package: Path, out: Path) -> None:
    with tempfile.TemporaryDirectory() as folder:
        collection = Collection(str(Path(folder) / "collection.anki2"))
        try:
            import_package(collection, package)
            deck_id = collection.decks.id_for_name(DECK)
            if deck_id is None:
                raise ValueError(f"{package.name} has no deck {DECK}")
            apply_fields(collection)
            apply_snapshot(collection)
            describe_deck(collection, deck_id)
            copy_pictures(collection)
            # A card the new templates made goes where its Deck Override sends it, but the import
            # left each override naming a deck of the exporting collection, so Anki falls back to
            # Default. Only Listening gains cards that way, and its override is `Hebrew`.
            collection.set_deck(
                collection.find_cards(f'"note:{NOTE_TYPE}" -"deck:{DECK}"'), deck_id
            )
            # As File > Export would write it with presets and media on, scheduling off, and
            # "Support older Anki versions" on. The Deck Override stays as the import left it,
            # since no import keeps it.
            collection.export_anki_package(
                out_path=str(out),
                options=ExportAnkiPackageOptions(
                    with_scheduling=False, with_deck_configs=True, with_media=True, legacy=True
                ),
                limit=DeckIdLimit(deck_id),
            )
        finally:
            collection.close()


def copy_pictures(collection: Collection) -> None:
    """Put each picture a note names into the media folder, from `tests/fixtures/media/`."""
    # From the fixtures rather than the package's own media, so the deck can only ship a picture
    # whose license that folder's README records. A recording would be a learner's to choose, and
    # every card reads its word aloud without one, so the samples hold none.
    media_folder = Path(collection.media.dir())
    for note_id in collection.find_notes(""):
        note = collection.get_note(note_id)
        if any("[sound:" in value for value in note.values()):
            raise ValueError(f"{note['Word']} holds a recording, which the starter deck leaves out")
        for filename in IMAGE_SOURCE.findall(" ".join(note.values())):
            fixture = MEDIA_FIXTURES / filename
            if not fixture.is_file():
                raise ValueError(
                    f"{note['Word']} names {filename}, which tests/fixtures/media/ lacks"
                )
            # Copied rather than passed to `write_data`, as `starter_collection` explains.
            shutil.copyfile(fixture, media_folder / filename)


def _note_type(collection: Collection) -> NotetypeDict:
    note_type = collection.models.by_name(NOTE_TYPE)
    if note_type is None:
        raise ValueError(f"the collection has no note type {NOTE_TYPE}")
    return note_type


def main() -> None:
    argparse.ArgumentParser(prog="rebuild-starter-deck", description=__doc__).parse_args()
    rebuild(STARTER_DECK, STARTER_DECK)
    print(f"Rebuilt {STARTER_DECK.relative_to(REPO_ROOT)} from the repo.")


if __name__ == "__main__":
    main()
