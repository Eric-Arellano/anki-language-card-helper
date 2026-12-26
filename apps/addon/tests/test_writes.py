import base64
import json
from collections.abc import Callable
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.note_type import DECK, FIELD_NAMES, NOTE_TYPE
from hebrew_editor_dev.paths import CONTRACTS
from hebrew_editor_dev.sandbox.collection import NoteEdit, edit_notes, saved_notes

PAGE_WRITES_CONTRACT = json.loads((CONTRACTS / "page-writes.json").read_text(encoding="utf-8"))
KELEV = saved_notes("notes-info-kelev-chatul-dag.json")[0]


@pytest.fixture
def collection(collection: Collection) -> Collection:
    """The starter deck, with כלב as its fixture has it."""
    fields = {name: field["value"] for name, field in KELEV["fields"].items()}
    edit_notes(collection, [NoteEdit(NoteId(KELEV["noteId"]), fields)])
    assert collection.db is not None
    # Anki sets `mod` itself whenever a note is saved.
    collection.db.execute("update notes set mod = ? where id = ?", KELEV["mod"], KELEV["noteId"])
    return collection


def notes_in(collection: Collection) -> dict[NoteId, dict[str, str]]:
    return {
        note_id: dict(collection.get_note(note_id).items()) for note_id in collection.find_notes("")
    }


def media_in(collection: Collection) -> dict[str, bytes]:
    return {path.name: path.read_bytes() for path in Path(collection.media.dir()).iterdir()}


@pytest.mark.parametrize("case", PAGE_WRITES_CONTRACT["cases"], ids=lambda case: case["name"])
def test_writes_keep_the_contract(
    collection: Collection, ask: Callable[[str, str, bytes], ApiResponse], case: dict
) -> None:
    request, expected = case["request"], case["expectedAnswer"]
    notes, media = notes_in(collection), media_in(collection)

    response = ask(request["method"], request["path"], json.dumps(request["body"]).encode())

    assert response.status == expected["status"]
    if "body" in expected:
        assert response.body == expected["body"]
    write = None if "ankiRefusal" in case else case.get("expectedWrite")
    match write:
        case None:
            assert response.changes is None
        case {"action": "addNote", "params": {"note": note}}:
            [note_id] = notes_in(collection).keys() - notes.keys()
            notes[note_id] = dict.fromkeys(FIELD_NAMES, "") | note["fields"]
            added = collection.get_note(note_id)
            assert added.tags == note["tags"]
            note_type = added.note_type()
            assert note_type is not None and note_type["name"] == note["modelName"]
            assert_answers_with_note(collection, response, note_id)
        case {"action": "updateNoteFields", "params": {"note": note}}:
            notes[NoteId(note["id"])] |= note["fields"]
            assert_answers_with_note(collection, response, NoteId(note["id"]))
        case {"action": "storeMediaFile", "params": {"data": data}}:
            media[expected["body"]["filename"]] = base64.b64decode(data)
    assert notes_in(collection) == notes
    assert media_in(collection) == media


def assert_answers_with_note(
    collection: Collection, response: ApiResponse, note_id: NoteId
) -> None:
    note = collection.get_note(note_id)
    assert response.body == {"noteId": note.id, "mod": note.mod, "fields": dict(note.items())}
    assert response.changes is not None and response.changes.note


def test_add_note_puts_its_cards_in_the_deck(
    collection: Collection, ask: Callable[[str, str, bytes], ApiResponse]
) -> None:
    note_type = collection.models.by_name(NOTE_TYPE)
    assert note_type is not None
    # The import left each deck override naming a deck this collection lacks, which Anki reads as
    # Default.
    for template in note_type["tmpls"]:
        template["did"] = None
    collection.models.update_dict(note_type)
    body = json.dumps({"fields": {"Word": "דג"}, "allowDuplicate": False}).encode()

    response = ask("POST", "/api/anki/notes", body)

    assert response.status == HTTPStatus.OK
    [note_id] = collection.find_notes("Word:דג")
    cards = collection.get_note(note_id).cards()
    assert {collection.decks.name(card.did) for card in cards} == {DECK}


def test_save_note_refuses_a_note_of_another_type(
    collection: Collection, ask: Callable[[str, str, bytes], ApiResponse]
) -> None:
    basic = collection.models.by_name("Basic")
    assert basic is not None
    note = collection.new_note(basic)
    note["Front"] = "כלב"
    deck_id = collection.decks.id_for_name("Hebrew")
    assert deck_id is not None
    collection.add_note(note, deck_id)
    body = json.dumps({"fields": {"Word": "חתול"}, "mod": note.mod}).encode()

    response = ask("POST", f"/api/anki/notes/{note.id}", body)

    assert response.status == HTTPStatus.NOT_FOUND


def test_a_write_whose_body_is_not_json_is_refused(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    for path in ("/api/anki/notes", f"/api/anki/notes/{KELEV['noteId']}", "/api/anki/media"):
        response = ask("POST", path, b"Word=\xff")
        assert response.status == HTTPStatus.BAD_REQUEST
