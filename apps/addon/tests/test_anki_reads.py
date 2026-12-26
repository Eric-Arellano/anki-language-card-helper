import base64
import unicodedata
from unittest.mock import ANY

import pytest
from anki.collection import Collection

from hebrew_editor import anki_reads
from hebrew_editor_dev.sandbox.collection import saved_notes, seed_notes

# The query the editor sends for notes whose word contains בית.
BAYIT_QUERY = '"note:Hebrew" "Word:*בית*"'


def test_notes_info_answers_as_ankiconnect_did(collection: Collection) -> None:
    [saved] = saved_notes("notes-info-lalechet.json")
    [note_id] = seed_notes(collection, "notes-info-lalechet.json")
    field_names = anki_reads.model_field_names(collection, "Hebrew")

    [note_info] = anki_reads.notes_info(collection, notes=[note_id])

    assert note_info == {
        "noteId": note_id,
        "modelName": saved["modelName"],
        "mod": ANY,
        # The starter deck orders the note type's fields its own way.
        "fields": {
            name: {"value": field["value"], "order": field_names.index(name)}
            for name, field in saved["fields"].items()
        },
    }


def test_notes_info_answers_an_empty_record_for_a_missing_note(collection: Collection) -> None:
    assert anki_reads.notes_info(collection, notes=[1]) == [{}]


def test_find_notes_finds_seeded_notes(collection: Collection) -> None:
    note_ids = seed_notes(collection, "notes-info-bayit.json")

    assert sorted(anki_reads.find_notes(collection, query=BAYIT_QUERY)) == sorted(note_ids)


def test_model_field_names_refuses_a_missing_note_type(collection: Collection) -> None:
    with pytest.raises(anki_reads.Refusal, match="model was not found: Hebrew 2"):
        anki_reads.model_field_names(collection, modelName="Hebrew 2")


def test_retrieve_media_file_answers_a_files_bytes(collection: Collection) -> None:
    filename = collection.media.write_data("note.txt", b"shalom")

    assert anki_reads.retrieve_media_file(collection, filename) == base64.b64encode(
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

    assert anki_reads.retrieve_media_file(collection, unnormalized) == base64.b64encode(
        b"shalom"
    ).decode("ascii")


def test_retrieve_media_file_answers_false_for_a_missing_file(collection: Collection) -> None:
    assert anki_reads.retrieve_media_file(collection, "missing.txt") is False


def test_read_refuses_a_param_the_read_lacks(collection: Collection) -> None:
    with pytest.raises(
        anki_reads.Refusal, match=r"^findNotes: got an unexpected keyword argument 'limit'$"
    ):
        anki_reads.read(collection, "findNotes", {"query": BAYIT_QUERY, "limit": 5})
