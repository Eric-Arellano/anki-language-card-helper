import base64
import json
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection
from anki.consts import QUEUE_TYPE_SUSPENDED
from anki.notes import NoteId

from hebrew_editor.api_response import ApiResponse
from hebrew_editor.note_type import DECK, FIELD_NAMES, NOTE_TYPE
from hebrew_editor_dev.sandbox.collection import (
    NoteEdit,
    Renames,
    edit_notes,
    rename,
    saved_notes,
)
from hebrew_editor_dev.testing.contract import Ask, load_contract

PAGE_WRITES_CONTRACT = load_contract("page-writes")
KELEV = saved_notes("notes-info-kelev-chatul-dag.json")[0]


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
        {"fields": {"Word": "דג"}, "allowDuplicate": False, "cardTypesToSuspend": []}
    ).encode()

    response = ask("POST", "/api/anki/notes", body)

    assert response.status == HTTPStatus.OK
    [note_id] = collection.find_notes("Word:דג")
    cards = collection.get_note(note_id).cards()
    assert {collection.decks.name(card.did) for card in cards} == {DECK}


def test_save_note_refuses_a_note_of_another_type(collection: Collection, ask: Ask) -> None:
    basic = collection.models.by_name("Basic")
    assert basic is not None
    note = collection.new_note(basic)
    note["Front"] = "כלב"
    deck_id = collection.decks.id_for_name("Hebrew")
    assert deck_id is not None
    collection.add_note(note, deck_id)
    body = json.dumps(
        {"fields": {"Word": "חתול"}, "mod": note.mod, "cardTypesToSuspend": []}
    ).encode()

    response = ask("POST", f"/api/anki/notes/{note.id}", body)

    assert response.status == HTTPStatus.NOT_FOUND


POINTED_DAG = {"Word": "דג", "Word pointed": "דָּג", "Meanings": "fish"}


def add(ask: Ask, fields: dict[str, str], suspend: list[str]) -> NoteId:
    body = json.dumps(
        {"fields": fields, "allowDuplicate": False, "cardTypesToSuspend": suspend}
    ).encode()
    response = ask("POST", "/api/anki/notes", body)
    assert response.status == HTTPStatus.OK
    assert isinstance(response.body, dict)
    return NoteId(response.body["noteId"])


def save(
    collection: Collection, ask: Ask, note_id: NoteId, fields: dict[str, str], suspend: list[str]
) -> ApiResponse:
    mod = collection.get_note(note_id).mod
    body = json.dumps({"fields": fields, "mod": mod, "cardTypesToSuspend": suspend}).encode()
    return ask("POST", f"/api/anki/notes/{note_id}", body)


def suspended_by_card_type(collection: Collection, note_id: NoteId) -> dict[str, bool]:
    return {
        str(card.template()["name"]): card.queue == QUEUE_TYPE_SUSPENDED
        for card in collection.get_note(note_id).cards()
    }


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

    assert suspended_by_card_type(collection, note_id) == {
        "Reading": False,
        "Writing": False,
        "Listening": True,
    }
    assert schema_time(collection) == schema
    assert collection.undo_status().undo == "Add Note"
    collection.undo()
    assert collection.find_notes("Word:דג") == []


def test_save_note_suspends_only_a_card_the_save_makes(collection: Collection, ask: Ask) -> None:
    # Without niqqud or a recording, a word has no Listening card.
    note_id = add(ask, {"Word": "דג", "Meanings": "fish"}, [])
    before = suspended_by_card_type(collection, note_id)
    assert before == {"Reading": False, "Writing": False}

    response = save(
        collection, ask, note_id, {"Word pointed": "דָּג"}, suspend=["Writing", "Listening"]
    )

    assert response.status == HTTPStatus.OK
    assert suspended_by_card_type(collection, note_id) == before | {"Listening": True}
    assert collection.undo_status().undo == "Update Note"
    collection.undo()
    assert collection.get_note(note_id)["Word pointed"] == ""
    assert suspended_by_card_type(collection, note_id) == before


def test_a_later_save_leaves_a_suspended_card_suspended(collection: Collection, ask: Ask) -> None:
    note_id = add(ask, POINTED_DAG, ["Listening"])

    save(collection, ask, note_id, {"Comments": "swims"}, suspend=[])

    assert suspended_by_card_type(collection, note_id)["Listening"]


ADD_DAG = (
    "/api/anki/notes",
    {"fields": {"Word": "דג"}, "allowDuplicate": False, "cardTypesToSuspend": []},
)
ADD_DAG_WITH_COMMENTS = (
    "/api/anki/notes",
    {
        "fields": {"Word": "דג", "Comments": "swims"},
        "allowDuplicate": False,
        "cardTypesToSuspend": [],
    },
)
SAVE_KELEV_WITH_COMMENTS = (
    f"/api/anki/notes/{KELEV['noteId']}",
    {
        "fields": {"Meanings": "hound", "Comments": "barks"},
        "mod": KELEV["mod"],
        "cardTypesToSuspend": [],
    },
)


@pytest.mark.parametrize(
    ("renames", "write", "message"),
    [
        (
            Renames(decks={"Hebrew": "Ivrit"}),
            ADD_DAG,
            "Anki has no deck named “Hebrew”. If you renamed that deck, rename it “Hebrew” again. "
            "Otherwise, click “Create Deck” in Anki, and name the new deck “Hebrew”.",
        ),
        (
            Renames(note_types={"Hebrew": "Ivrit"}),
            ADD_DAG,
            "Anki's “Hebrew” note type is now named “Ivrit”. The card helper finds your words only "
            "under the name “Hebrew”. Choose “Tools › Manage Note Types”, select “Ivrit”, "
            "click “Rename”, and enter “Hebrew”.",
        ),
        *(
            (
                Renames(fields={"Comments": "Notes"}),
                write,
                "Anki's “Hebrew” note type has no field named “Comments”. It also has a field "
                "named “Notes” that the card helper doesn't know. If you renamed a field, rename "
                "that field back in Anki. Choose “Tools › Manage Note Types”, select "
                "“Hebrew”, and click “Fields”.",
            )
            for write in (ADD_DAG_WITH_COMMENTS, SAVE_KELEV_WITH_COMMENTS)
        ),
    ],
    ids=["add-without-deck", "add-without-note-type", "add-without-field", "save-without-field"],
)
def test_a_write_names_what_was_renamed_in_anki_and_changes_nothing(
    collection: Collection, ask: Ask, renames: Renames, write: tuple[str, dict], message: str
) -> None:
    rename(collection, renames)
    notes = notes_in(collection)
    path, body = write

    response = ask("POST", path, json.dumps(body).encode())

    assert response == ApiResponse(HTTPStatus.SERVICE_UNAVAILABLE, {"message": message})
    assert notes_in(collection) == notes


@pytest.mark.parametrize(
    ("write", "anki_function", "module"),
    [
        (ADD_DAG, "add_note", "writes.py"),
        (SAVE_KELEV_WITH_COMMENTS, "update_note", "writes.py"),
        (
            ("/api/anki/media", {"filename": "dag.jpg", "data": "AA=="}),
            "media.write_data",
            "media.py",
        ),
    ],
    ids=["add", "save", "media"],
)
def test_a_write_anki_fails_says_where_without_naming_a_path(
    collection: Collection,
    ask: Ask,
    monkeypatch: pytest.MonkeyPatch,
    write: tuple[str, dict],
    anki_function: str,
    module: str,
) -> None:
    media_folder = collection.media.dir()

    def fail(*_: object) -> None:
        raise OSError(f"Failed to write to {media_folder}")

    *owner, name = anki_function.split(".")
    monkeypatch.setattr(collection.media if owner else collection, name, fail)
    path, body = write

    response = ask("POST", path, json.dumps(body).encode())

    assert response.status == HTTPStatus.INTERNAL_SERVER_ERROR
    assert isinstance(response.body, dict)
    details = response.body["details"]
    assert details.startswith("OSError at ")
    # With the space, so this file's own name doesn't count.
    assert f" {module}:" in details
    assert media_folder not in details


def test_a_write_whose_body_is_not_json_is_refused(
    ask: Ask,
) -> None:
    for path in ("/api/anki/notes", f"/api/anki/notes/{KELEV['noteId']}", "/api/anki/media"):
        response = ask("POST", path, b"Word=\xff")
        assert response.status == HTTPStatus.BAD_REQUEST
