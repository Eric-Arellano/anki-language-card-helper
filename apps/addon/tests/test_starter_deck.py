import re
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.decks import DeckId
from anki.sound import TTSTag

from hebrew_editor.note_type import DECK, DECK_DESCRIPTION, FIELD_NAMES, FIELDS
from hebrew_editor_dev.paths import MEDIA_FIXTURES, STARTER_DECK
from hebrew_editor_dev.sandbox.collection import Renames, import_package, rename
from hebrew_editor_dev.sandbox.starter_deck import (
    IMAGE_SOURCE,
    apply_fields,
    rebuild,
    snapshot_part,
)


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


def test_starter_deck_shows_the_fields_as_the_repo_records_them(collection: Collection) -> None:
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None

    # A failure here means `just rebuild-starter-deck` didn't follow a change to `note-type.ts`.
    assert [{key: field[key] for key in FIELDS[0]} for field in note_type["flds"]] == FIELDS


def test_starter_deck_links_to_the_page_on_studying(collection: Collection) -> None:
    deck = collection.decks.by_name(DECK)
    assert deck is not None
    assert deck["desc"] == DECK_DESCRIPTION


def test_starter_deck_holds_its_decks_with_their_presets(collection: Collection) -> None:
    assert {
        deck.name: collection.decks.config_dict_for_deck_id(DeckId(deck.id))["name"]
        for deck in collection.decks.all_names_and_ids()
        if deck.name != "Default"
    } == {"Hebrew": "Default", "Hebrew::Writing": "Hebrew Writing"}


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
        "Hebrew::Writing": ["Variant 1"] + ["Writing"] * 3,
    }


def test_apply_fields_moves_each_value_with_its_field(collection: Collection) -> None:
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None
    values = {
        note_id: dict(collection.get_note(note_id).items()) for note_id in collection.find_notes("")
    }
    note_type["flds"].reverse()
    collection.models.update_dict(note_type)

    apply_fields(collection)

    reordered = collection.models.by_name("Hebrew")
    assert reordered is not None
    assert [field["name"] for field in reordered["flds"]] == FIELD_NAMES
    assert values == {
        note_id: dict(collection.get_note(note_id).items()) for note_id in collection.find_notes("")
    }


def test_apply_fields_refuses_a_field_the_repo_does_not_name(collection: Collection) -> None:
    rename(collection, Renames(fields={"Notes": "Comments"}))

    with pytest.raises(ValueError, match="Comments"):
        apply_fields(collection)


def spoken_by_word(collection: Collection) -> dict[str, list[list[str]]]:
    """What each card but a variant reads aloud, front and back, as Anki renders it."""
    spoken: dict[str, list[list[str]]] = {}
    for card_id in collection.find_cards('"note:Hebrew" -"card:Variant 1"'):
        card = collection.get_card(card_id)
        output = card.render_output()
        tags = [*output.question_av_tags, *output.answer_av_tags]
        assert all(isinstance(tag, TTSTag) for tag in tags)
        spoken.setdefault(card.note()["Word"], []).append(
            [tag.field_text for tag in tags if isinstance(tag, TTSTag)]
        )
    return spoken


def test_starter_deck_reads_each_word_aloud_and_a_verbs_past_too(collection: Collection) -> None:
    assert spoken_by_word(collection) == {
        "כלב": [["כֶּלֶב"]] * 3,
        "גדול": [["גָּדוֹל"]] * 3,
        "ללכת": [["לָלֶכֶת הָלַךְ"]] * 3,
    }


# As a verb typed in Anki rather than the card helper may be.
def test_starter_deck_reads_a_verb_without_a_pointed_answer_aloud(collection: Collection) -> None:
    [note_id] = collection.find_notes("Word:ללכת")
    note = collection.get_note(note_id)
    note["Answer pointed"] = ""
    collection.update_note(note)

    assert spoken_by_word(collection)["ללכת"] == [["לָלֶכֶת"]] * 3


def test_a_word_without_niqqud_shows_its_answer_and_has_nothing_to_play(
    collection: Collection,
) -> None:
    [note_id] = collection.find_notes("Word:כלב")
    note = collection.get_note(note_id)
    note["Word pointed"] = ""
    note["Answer pointed"] = ""
    collection.update_note(note)

    rendered = {str(card.template()["name"]): card.render_output() for card in note.cards()}
    for card_type in ["Reading", "Writing"]:
        assert re.search(r'class="answer-pointed"[^>]*>כלב טוב', rendered[card_type].answer_text)
        assert rendered[card_type].answer_av_tags == []
    assert "כלב</bdi>" in rendered["Variant 1"].answer_text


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
