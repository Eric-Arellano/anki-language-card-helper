import base64
import json
from collections.abc import Sequence
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.consts import QUEUE_TYPE_MANUALLY_BURIED
from anki.notes import Note, NoteId

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.note_type import DECK, FIELD_NAMES, NOTE_TYPE
from hebrew_editor_dev.sandbox.collection import (
    NoteEdit,
    Renames,
    edit_notes,
    note_type_named,
    rename,
    saved_notes,
)
from hebrew_editor_dev.testing.contract import Ask, load_contract

PAGE_WRITES_CONTRACT = load_contract("page-writes")
KELEV = saved_notes("notes-info-kelev-chatul-dag.json")[0]
GADOL_ID = NoteId(1762227141403)


@pytest.fixture
def collection(collection: Collection) -> Collection:
    """The samples, with כלב as its fixture has it."""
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
def test_writes_keep_the_contract(collection: Collection, ask: Ask, case: dict) -> None:
    request, expected = case["request"], case["expectedAnswer"]
    notes, media = notes_in(collection), media_in(collection)

    response = ask(request["method"], request["path"], json.dumps(request["body"]).encode())

    assert response.status == expected["status"]
    if "body" in expected:
        assert response.body == expected["body"]
    match case.get("expectedWrite"):
        case None:
            assert response.changes is None
        case {"kind": "noteAdded", "noteType": note_type_name, "fields": fields, "tags": tags}:
            [note_id] = notes_in(collection).keys() - notes.keys()
            notes[note_id] = dict.fromkeys(FIELD_NAMES, "") | fields
            added = collection.get_note(note_id)
            assert added.tags == tags
            note_type = added.note_type()
            assert note_type is not None and note_type["name"] == note_type_name
            assert_answers_with_note(collection, response, note_id)
        case {"kind": "fieldsSaved", "noteId": note_id, "fields": fields}:
            notes[NoteId(note_id)] |= fields
            assert_answers_with_note(collection, response, NoteId(note_id))
        case {"kind": "mediaStored", "data": data}:
            media[expected["body"]["filename"]] = base64.b64decode(data)
        case write:
            pytest.fail(f"no such kind of write: {write}")
    for note_id, meanings in case.get("expectedWrite", {}).get("otherMeanings", {}).items():
        notes[NoteId(int(note_id))]["Meanings"] = meanings
    assert notes_in(collection) == notes
    assert media_in(collection) == media


def assert_answers_with_note(
    collection: Collection, response: ApiResponse, note_id: NoteId
) -> None:
    note = collection.get_note(note_id)
    assert response.body == {"noteId": note.id, "mod": note.mod, "fields": dict(note.items())}
    assert response.changes is not None and response.changes.note


def test_add_note_puts_its_cards_in_the_deck(collection: Collection, ask: Ask) -> None:
    note_type = collection.models.by_name(NOTE_TYPE)
    assert note_type is not None
    # The import left each deck override naming a deck this collection lacks, which Anki reads as
    # Default.
    for template in note_type["tmpls"]:
        template["did"] = None
    collection.models.update_dict(note_type)
    body = json.dumps(
        {
            # Without a meaning, a word has no Writing card, whose own deck would be another.
            "fields": {"Word": "דג", "Meanings": "fish"},
            "allowDuplicate": False,
            "cardTypesToSuspend": [],
            "otherNotes": [],
        }
    ).encode()

    response = ask("POST", "/api/anki/notes", body)

    assert response.status == HTTPStatus.OK
    [note_id] = collection.find_notes("Word:דג")
    cards = collection.get_note(note_id).cards()
    assert [collection.decks.name(card.did) for card in cards] == [DECK, DECK]


def add_basic_note(collection: Collection) -> Note:
    basic = collection.models.by_name("Basic")
    assert basic is not None
    note = collection.new_note(basic)
    note["Front"] = "כלב"
    deck_id = collection.decks.id_for_name("Hebrew")
    assert deck_id is not None
    collection.add_note(note, deck_id)
    return note


def test_save_note_refuses_a_note_of_another_type(collection: Collection, ask: Ask) -> None:
    note = add_basic_note(collection)
    body = json.dumps(
        {
            "fields": {"Word": "חתול"},
            "mod": note.mod,
            "cardTypesToSuspend": [],
            "cardTypesToUnsuspend": [],
            "otherNotes": [],
        }
    ).encode()

    response = ask("POST", f"/api/anki/notes/{note.id}", body)

    assert response.status == HTTPStatus.NOT_FOUND


POINTED_DAG = {"Word": "דג", "Word pointed": "דָּג", "Meanings": "fish"}


def add(ask: Ask, fields: dict[str, str], suspend: list[str]) -> NoteId:
    body = json.dumps(
        {"fields": fields, "allowDuplicate": False, "cardTypesToSuspend": suspend, "otherNotes": []}
    ).encode()
    response = ask("POST", "/api/anki/notes", body)
    assert response.status == HTTPStatus.OK
    assert isinstance(response.body, dict)
    return NoteId(response.body["noteId"])


def save(
    collection: Collection,
    ask: Ask,
    note_id: NoteId,
    fields: dict[str, str],
    suspend: Sequence[str] = (),
    unsuspend: Sequence[str] = (),
) -> ApiResponse:
    mod = collection.get_note(note_id).mod
    body = json.dumps(
        {
            "fields": fields,
            "mod": mod,
            "cardTypesToSuspend": list(suspend),
            "cardTypesToUnsuspend": list(unsuspend),
            "otherNotes": [],
        }
    ).encode()
    return ask("POST", f"/api/anki/notes/{note_id}", body)


def cards_on(ask: Ask, note_id: NoteId) -> object:
    return ask("GET", f"/api/anki/notes/{note_id}/cards", b"").body


def schema_time(collection: Collection) -> int:
    assert collection.db is not None
    return collection.db.scalar("select scm from col")


def test_add_note_suspends_the_card_types_asked_and_one_undo_takes_back_both(
    collection: Collection, ask: Ask
) -> None:
    # So the next word has nothing of its own to set up.
    add(ask, {"Word": "חתול"}, [])
    schema = schema_time(collection)

    note_id = add(ask, POINTED_DAG, ["Listening"])

    assert cards_on(ask, note_id) == {"Reading": True, "Writing": True, "Listening": False}
    assert schema_time(collection) == schema
    assert collection.undo_status().undo == "Add Note"
    collection.undo()
    assert collection.find_notes("Word:דג") == []


def test_save_note_suspends_a_card_it_makes(collection: Collection, ask: Ask) -> None:
    # Without niqqud or a recording, a word has no Listening card.
    note_id = add(ask, {"Word": "דג", "Meanings": "fish"}, [])
    before = {"Reading": True, "Writing": True}
    assert cards_on(ask, note_id) == before

    save(collection, ask, note_id, {"Word pointed": "דָּג"}, suspend=["Listening"])

    assert cards_on(ask, note_id) == before | {"Listening": False}
    collection.undo()
    assert collection.get_note(note_id)["Word pointed"] == ""
    assert cards_on(ask, note_id) == before


def test_save_note_turns_cards_on_and_off_without_a_field_and_one_undo_takes_it_back(
    collection: Collection, ask: Ask
) -> None:
    note_id = add(ask, POINTED_DAG, ["Writing"])
    schema = schema_time(collection)

    response = save(collection, ask, note_id, {}, suspend=["Listening"], unsuspend=["Writing"])

    assert response.status == HTTPStatus.OK
    assert response.changes is not None and response.changes.study_queues
    assert cards_on(ask, note_id) == {"Reading": True, "Writing": True, "Listening": False}
    assert schema_time(collection) == schema
    assert collection.undo_status().undo == "Update Note"
    collection.undo()
    assert cards_on(ask, note_id) == {"Reading": True, "Writing": False, "Listening": True}
    # The add is still there to undo.
    assert collection.undo_status().undo == "Add Note"


def test_save_note_turns_off_a_tricky_forms_card_and_keeps_its_fields(
    collection: Collection, ask: Ask
) -> None:
    tricky_form = {"Tricky form 1 prompt": "female dog", "Tricky form 1 answer": "כַּלְבָּה"}
    note_id = add(ask, POINTED_DAG | tricky_form, [])

    save(collection, ask, note_id, {}, suspend=["Tricky form 1"])

    assert cards_on(ask, note_id) == {
        "Reading": True,
        "Writing": True,
        "Listening": True,
        "Tricky form 1": False,
    }
    assert collection.get_note(note_id)["Tricky form 1 answer"] == "כַּלְבָּה"


def test_save_note_leaves_other_suspended_and_buried_cards_alone(
    collection: Collection, ask: Ask
) -> None:
    note_id = add(ask, POINTED_DAG, [])
    reading, writing, listening = collection.get_note(note_id).cards()
    collection.sched.suspend_cards([reading.id, listening.id])
    collection.sched.bury_cards([writing.id])

    save(collection, ask, note_id, {"Meanings": "carp"}, unsuspend=["Writing"])

    assert cards_on(ask, note_id) == {"Reading": False, "Writing": True, "Listening": False}
    assert collection.get_card(writing.id).queue == QUEUE_TYPE_MANUALLY_BURIED


def test_save_note_names_a_field_renamed_in_anki_and_changes_nothing(
    collection: Collection, ask: Ask
) -> None:
    rename(collection, Renames(fields={"Comments": "Notes"}))
    notes = notes_in(collection)

    response = save(
        collection,
        ask,
        NoteId(KELEV["noteId"]),
        {"Meanings": "hound", "Comments": "barks"},
    )

    assert response == ApiResponse(
        HTTPStatus.SERVICE_UNAVAILABLE,
        {
            "message": "Anki's “Hebrew” note type has no field named “Comments”. If you renamed a "
            "field, rename that field back in Anki. Choose “Tools › Manage Note Types”, select "
            "“Hebrew”, and click “Fields”."
        },
    )
    assert notes_in(collection) == notes


def test_save_note_keeps_what_a_field_of_the_learners_own_holds(
    collection: Collection, ask: Ask
) -> None:
    note_type = note_type_named(collection, NOTE_TYPE)
    collection.models.add_field(note_type, collection.models.new_field("Source"))
    collection.models.update_dict(note_type)
    note_id = NoteId(KELEV["noteId"])
    edit_notes(collection, [NoteEdit(note_id, {"Source": "class"})])

    response = save(collection, ask, note_id, {"Meanings": "hound"})

    assert response.status == HTTPStatus.OK
    note = collection.get_note(note_id)
    assert (note["Meanings"], note["Source"]) == ("hound", "class")


@pytest.mark.parametrize(
    ("path", "body", "undo_name"),
    [
        ("/api/anki/notes", {"fields": POINTED_DAG, "allowDuplicate": False}, "Add Note"),
        (
            f"/api/anki/notes/{KELEV['noteId']}",
            {"fields": {"Meanings": "hound"}, "mod": KELEV["mod"], "cardTypesToUnsuspend": []},
            "Update Note",
        ),
    ],
    ids=["add", "save"],
)
def test_one_undo_takes_back_a_word_and_the_other_notes_it_changed(
    collection: Collection, ask: Ask, path: str, body: dict, undo_name: str
) -> None:
    notes = notes_in(collection)
    other = {"noteId": GADOL_ID, "mod": collection.get_note(GADOL_ID).mod, "meanings": "big"}

    response = ask(
        "POST", path, json.dumps(body | {"cardTypesToSuspend": [], "otherNotes": [other]}).encode()
    )

    assert response.status == HTTPStatus.OK
    assert collection.get_note(GADOL_ID)["Meanings"] == "big"
    assert collection.undo_status().undo == undo_name
    collection.undo()
    assert notes_in(collection) == notes


def test_add_note_refuses_to_change_another_note_of_another_type(
    collection: Collection, ask: Ask
) -> None:
    basic = add_basic_note(collection)
    other = {"noteId": basic.id, "mod": basic.mod, "meanings": "big"}
    body = {
        "fields": POINTED_DAG,
        "allowDuplicate": False,
        "cardTypesToSuspend": [],
        "otherNotes": [other],
    }
    notes = notes_in(collection)

    response = ask("POST", "/api/anki/notes", json.dumps(body).encode())

    assert response.status == HTTPStatus.PRECONDITION_FAILED
    assert notes_in(collection) == notes
