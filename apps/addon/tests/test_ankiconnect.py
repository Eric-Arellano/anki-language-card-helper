import base64
import unicodedata
from typing import cast
from unittest.mock import ANY

import pytest
from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor import ankiconnect
from hebrew_editor_dev.sandbox.collection import saved_notes, seed_notes

# The query the editor sends for notes whose word contains בית.
BAYIT_QUERY = '"note:Hebrew" "Word:*בית*"'


def test_notes_info_answers_as_ankiconnect_did(collection: Collection) -> None:
    [saved] = saved_notes("notes-info-lalechet.json")
    [note_id] = seed_notes(collection, "notes-info-lalechet.json")
    field_names = ankiconnect.model_field_names(collection, "Hebrew")

    [note_info] = ankiconnect.notes_info(collection, notes=[note_id])

    assert note_info == {
        **saved,
        "noteId": note_id,
        "mod": ANY,
        "cards": ANY,
        # The starter deck orders the note type's fields its own way.
        "fields": {
            name: {"value": field["value"], "order": field_names.index(name)}
            for name, field in saved["fields"].items()
        },
    }
    assert len(collection.get_note(note_id).card_ids()) == len(saved["cards"])


def test_notes_info_finds_notes_by_query(collection: Collection) -> None:
    note_ids = seed_notes(collection, "notes-info-bayit.json")

    # Each is found, so none is the empty record.
    found = cast(list[ankiconnect.NoteInfo], ankiconnect.notes_info(collection, query=BAYIT_QUERY))

    assert sorted(note_info["noteId"] for note_info in found) == sorted(note_ids)


def test_notes_info_answers_an_empty_record_for_a_missing_note(collection: Collection) -> None:
    assert ankiconnect.notes_info(collection, notes=[1]) == [{}]


def test_notes_info_refuses_without_notes_or_a_query(collection: Collection) -> None:
    with pytest.raises(ankiconnect.Refusal, match='Must provide either "notes" or a "query"'):
        ankiconnect.notes_info(collection)


def test_find_notes_finds_seeded_notes(collection: Collection) -> None:
    note_ids = seed_notes(collection, "notes-info-bayit.json")

    assert sorted(ankiconnect.find_notes(collection, query=BAYIT_QUERY)) == sorted(note_ids)


def test_find_notes_answers_nothing_without_a_query(collection: Collection) -> None:
    assert ankiconnect.find_notes(collection) == []


def test_model_field_names_refuses_a_missing_note_type(collection: Collection) -> None:
    with pytest.raises(ankiconnect.Refusal, match="model was not found: Hebrew 2"):
        ankiconnect.model_field_names(collection, modelName="Hebrew 2")


def test_retrieve_media_file_answers_a_files_bytes(collection: Collection) -> None:
    filename = collection.media.write_data("note.txt", b"shalom")

    assert ankiconnect.retrieve_media_file(collection, filename) == base64.b64encode(
        b"shalom"
    ).decode("ascii")


def test_retrieve_media_file_finds_a_file_named_in_another_unicode_form(
    collection: Collection,
) -> None:
    # The shin dot before the qamats, which NFC puts after it. Anki stores the name in NFC. Only on
    # Linux, as CI runs, does a name in another form miss the file: macOS finds it either way.
    unnormalized = "\u05e9\u05c1\u05b8\u05dc\u05d5\u05b9\u05dd.txt"
    assert unicodedata.normalize("NFC", unnormalized) != unnormalized
    collection.media.write_data(unnormalized, b"shalom")

    assert ankiconnect.retrieve_media_file(collection, unnormalized) == base64.b64encode(
        b"shalom"
    ).decode("ascii")


def test_retrieve_media_file_answers_false_for_a_missing_file(collection: Collection) -> None:
    assert ankiconnect.retrieve_media_file(collection, "missing.txt") is False


def test_read_refuses_a_param_the_read_lacks(collection: Collection) -> None:
    with pytest.raises(
        ankiconnect.Refusal, match=r"^findNotes: got an unexpected keyword argument 'limit'$"
    ):
        ankiconnect.read(collection, "findNotes", {"limit": 5})


def a_new_note(**fields: str) -> ankiconnect.NewNote:
    return {"deckName": "Hebrew", "modelName": "Hebrew", "fields": fields}


def test_add_note_adds_a_note(collection: Collection) -> None:
    note_id, _ = ankiconnect.add_note(
        collection, {**a_new_note(Word="דג", Meanings="fish"), "tags": ["animals food"]}
    )

    note = collection.get_note(NoteId(note_id))
    assert (note["Word"], note["Meanings"], note.tags) == ("דג", "fish", ["animals", "food"])


def test_add_note_skips_a_field_the_note_type_lacks(collection: Collection) -> None:
    note_id, _ = ankiconnect.add_note(collection, a_new_note(Word="דג", Hebrew="דג"))

    assert collection.get_note(NoteId(note_id))["Word"] == "דג"


def test_add_note_refuses_a_duplicate(collection: Collection) -> None:
    with pytest.raises(
        ankiconnect.Refusal, match=r"^cannot create note because it is a duplicate$"
    ):
        ankiconnect.add_note(collection, a_new_note(Word="כלב"))


def test_add_note_adds_a_duplicate_when_allowed(collection: Collection) -> None:
    ankiconnect.add_note(
        collection, {**a_new_note(Word="כלב"), "options": {"allowDuplicate": True}}
    )

    assert len(collection.find_notes('"Word:כלב"')) == 2


def test_add_note_refuses_an_empty_first_field(collection: Collection) -> None:
    with pytest.raises(ankiconnect.Refusal, match=r"^cannot create note because it is empty$"):
        ankiconnect.add_note(collection, a_new_note(Meanings="fish"))


def test_add_note_refuses_a_missing_deck(collection: Collection) -> None:
    with pytest.raises(ankiconnect.Refusal, match=r"^deck was not found: Spanish$"):
        ankiconnect.add_note(collection, {**a_new_note(Word="דג"), "deckName": "Spanish"})


def test_add_note_refuses_media(collection: Collection) -> None:
    note = {**a_new_note(Word="דג"), "picture": [{"url": "https://example.com/dag.jpg"}]}

    with pytest.raises(ankiconnect.Refusal, match=r"^this app takes no picture in a note$"):
        ankiconnect.add_note(collection, cast(ankiconnect.NewNote, note))
    assert collection.find_notes('"Word:דג"') == []


def test_update_note_fields_changes_only_the_fields_named(collection: Collection) -> None:
    [note_id] = collection.find_notes('"Word:כלב"')
    before = collection.get_note(note_id)

    ankiconnect.update_note_fields(collection, {"id": note_id, "fields": {"Meanings": "hound"}})

    after = collection.get_note(note_id)
    assert dict(after.items()) == {**dict(before.items()), "Meanings": "hound"}


def test_update_note_fields_refuses_a_missing_note(collection: Collection) -> None:
    with pytest.raises(ankiconnect.Refusal, match=r"^Note was not found: 1$"):
        ankiconnect.update_note_fields(collection, {"id": 1, "fields": {"Meanings": "hound"}})


def test_store_media_file_keeps_different_bytes_under_a_new_name(collection: Collection) -> None:
    first = ankiconnect.store_media_file(
        collection, "dag.txt", base64.b64encode(b"fish").decode(), deleteExisting=False
    )
    second = ankiconnect.store_media_file(
        collection, "dag.txt", base64.b64encode(b"carp").decode(), deleteExisting=False
    )

    assert first == "dag.txt"
    assert second != first
    assert ankiconnect.retrieve_media_file(collection, first) == base64.b64encode(b"fish").decode()


def test_store_media_file_replaces_a_file_by_default(collection: Collection) -> None:
    ankiconnect.store_media_file(collection, "dag.txt", base64.b64encode(b"fish").decode())

    stored = ankiconnect.store_media_file(collection, "dag.txt", base64.b64encode(b"carp").decode())

    assert stored == "dag.txt"
    assert ankiconnect.retrieve_media_file(collection, stored) == base64.b64encode(b"carp").decode()
