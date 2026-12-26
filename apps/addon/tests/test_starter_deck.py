from pathlib import Path

from anki.collection import Collection
from anki.decks import DeckId

from hebrew_editor_dev.paths import MEDIA_FIXTURES, STARTER_DECK
from hebrew_editor_dev.sandbox.collection import import_package
from hebrew_editor_dev.sandbox.starter_deck import IMAGE_SOURCE, rebuild, snapshot_part


def imported(folder: Path, package: Path) -> Collection:
    collection = Collection(str(folder / "collection.anki2"))
    import_package(collection, package)
    return collection


def card_types_by_deck(collection: Collection) -> dict[str, list[str]]:
    by_deck: dict[str, list[str]] = {}
    for card_id in collection.find_cards('"note:Hebrew"'):
        card = collection.get_card(card_id)
        by_deck.setdefault(collection.decks.name(card.did), []).append(str(card.template()["name"]))
    return {deck: sorted(card_types) for deck, card_types in by_deck.items()}


def test_starter_deck_holds_the_snapshots_templates_and_styling(collection: Collection) -> None:
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None

    # A failure here means `just rebuild-starter-deck` didn't follow `pnpm snapshot-note-type`.
    for template in note_type["tmpls"]:
        assert template["qfmt"] == snapshot_part(f"{template['name']}.front.html")
        assert template["afmt"] == snapshot_part(f"{template['name']}.back.html")
    assert note_type["css"] == snapshot_part("styling.css")


def test_starter_deck_holds_its_decks_with_their_presets(collection: Collection) -> None:
    assert {
        deck.name: collection.decks.config_dict_for_deck_id(DeckId(deck.id))["name"]
        for deck in collection.decks.all_names_and_ids()
        if deck.name != "Default"
    } == {"Hebrew": "Default", "Hebrew::Production": "Hebrew Production"}


# Imported alone, since the sandbox's collection holds every picture fixture whatever the deck
# brings.
def test_starter_deck_holds_the_samples_with_pictures_and_no_recordings(tmp_path: Path) -> None:
    collection = imported(tmp_path, STARTER_DECK)
    notes = [collection.get_note(note_id) for note_id in collection.find_notes("")]
    media_folder = Path(collection.media.dir())

    assert {note["Word"]: IMAGE_SOURCE.findall(" ".join(note.values())) for note in notes} == {
        "כלב": [
            "dog-on-a-beach.jpg",
            "white-puppy.jpg",
        ],
        "גדול": [],
        "ללכת": ["two-people-walking.jpg"],
    }
    for note in notes:
        for filename in IMAGE_SOURCE.findall(" ".join(note.values())):
            assert (media_folder / filename).read_bytes() == (
                MEDIA_FIXTURES / filename
            ).read_bytes()
        for value in note.values():
            assert "[sound:" not in value
    collection.close()


def test_starter_deck_gives_each_sample_a_listening_card_in_hebrew(
    collection: Collection,
) -> None:
    assert card_types_by_deck(collection) == {
        "Hebrew": ["Listening"] * 3 + ["Reading"] * 3,
        "Hebrew::Production": ["Production"] * 3 + ["Variant 1"],
    }


def test_rebuild_keeps_the_notes_and_their_ids(tmp_path: Path, collection: Collection) -> None:
    rebuilt = tmp_path / "rebuilt" / "Hebrew.apkg"
    rebuilt.parent.mkdir()

    rebuild(STARTER_DECK, rebuilt)

    rebuilt_collection = imported(rebuilt.parent, rebuilt)
    try:
        assert sorted(rebuilt_collection.find_notes("")) == sorted(collection.find_notes(""))
        assert card_types_by_deck(rebuilt_collection) == card_types_by_deck(collection)
    finally:
        rebuilt_collection.close()
