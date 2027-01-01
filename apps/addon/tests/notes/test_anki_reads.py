import base64
import unicodedata
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor.note_type import CARD_TEMPLATES, FIELDS, STYLING
from hebrew_editor.notes import anki_reads
from hebrew_editor_dev.sandbox.collection import saved_notes, seed_notes


def test_notes_info_answers_as_ankiconnect_did(collection: Collection) -> None:
    [saved] = saved_notes("notes-info-lalechet.json")
    [note_id] = seed_notes(collection, "notes-info-lalechet.json")
    field_names = anki_reads.model_field_names(collection, "Hebrew")

    [note_info] = anki_reads.notes_info(collection, notes=[note_id])

    assert note_info == {
        "noteId": note_id,
        "modelName": saved["modelName"],
        "mod": saved["mod"],
        # The fixture predates the note type's order.
        "fields": {
            name: {"value": field["value"], "order": field_names.index(name)}
            for name, field in saved["fields"].items()
        },
    }


def test_notes_info_answers_an_empty_record_for_a_missing_note(collection: Collection) -> None:
    assert anki_reads.notes_info(collection, notes=[1]) == [{}]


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


def test_retrieve_media_file_reads_nothing_outside_the_media_folder(
    collection: Collection,
) -> None:
    beside = Path(collection.path)
    assert beside.parent == Path(collection.media.dir()).parent

    assert anki_reads.retrieve_media_file(collection, f"../{beside.name}") is False


def test_the_other_reads_answer_with_what_anki_holds(collection: Collection) -> None:
    assert anki_reads.deck_names(collection) == ["Default", "Hebrew", "Hebrew::Writing"]
    assert "Hebrew" in anki_reads.model_names(collection)
    assert anki_reads.model_field_descriptions(collection, "Hebrew") == [
        field["description"] for field in FIELDS
    ]
    assert anki_reads.model_templates(collection, "Hebrew") == {
        template["name"]: {"Front": template["qfmt"], "Back": template["afmt"]}
        for template in CARD_TEMPLATES
    }
    assert anki_reads.model_styling(collection, "Hebrew") == {"css": STYLING}


def test_read_refuses_a_param_the_read_lacks(collection: Collection) -> None:
    with pytest.raises(
        anki_reads.Refusal, match=r"^findNotes: got an unexpected keyword argument 'limit'$"
    ):
        anki_reads.read(collection, "findNotes", {"query": "Word:כלב", "limit": 5})
