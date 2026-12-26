"""What the page may ask Anki for by name, answered as AnkiConnect 6 answers it, and the writes
`writes.py` makes once it has checked them.

Each takes AnkiConnect's params as keywords, by AnkiConnect's names, and refuses in its words.
"""

import base64
import inspect
import unicodedata
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import NotRequired, TypedDict

from anki.collection import Collection, OpChanges
from anki.errors import NotFoundError
from anki.models import NotetypeDict
from anki.notes import Note, NoteFieldsCheckResult, NoteId

# AnkiConnect names the Anki profile a note belongs to, and a collection opened outside Anki has
# none. This is the name Anki gives a first profile, which the fixtures were saved from.
PROFILE = "User 1"


class Refusal(Exception):
    """AnkiConnect would answer with this error."""


class DuplicateRefusal(Refusal):
    """Another note of the type has the same first field."""


class FieldInfo(TypedDict):
    value: str
    # The field's place in its note type.
    order: int


class NoteInfo(TypedDict):
    noteId: int
    profile: str
    tags: list[str]
    fields: dict[str, FieldInfo]
    modelName: str
    # Seconds since the epoch.
    mod: int
    cards: list[int]


class NoteOptions(TypedDict):
    allowDuplicate: NotRequired[bool]


class NewNote(TypedDict):
    deckName: str
    modelName: str
    fields: dict[str, str]
    tags: NotRequired[list[str]]
    options: NotRequired[NoteOptions]


class NoteUpdate(TypedDict):
    id: int
    fields: dict[str, str]


def version(collection: Collection) -> int:
    return 6


def deck_names(collection: Collection) -> list[str]:
    return [deck.name for deck in collection.decks.all_names_and_ids()]


def model_names(collection: Collection) -> list[str]:
    return [note_type.name for note_type in collection.models.all_names_and_ids()]


def model_field_names(collection: Collection, modelName: str) -> list[str]:
    return [field["name"] for field in _note_type(collection, modelName)["flds"]]


def model_field_descriptions(collection: Collection, modelName: str) -> list[str]:
    return [field["description"] for field in _note_type(collection, modelName)["flds"]]


def model_templates(collection: Collection, modelName: str) -> dict[str, dict[str, str]]:
    return {
        template["name"]: {"Front": template["qfmt"], "Back": template["afmt"]}
        for template in _note_type(collection, modelName)["tmpls"]
    }


def model_styling(collection: Collection, modelName: str) -> dict[str, str]:
    return {"css": _note_type(collection, modelName)["css"]}


def find_notes(collection: Collection, query: str | None = None) -> list[int]:
    return [] if query is None else list(collection.find_notes(query))


def notes_info(
    collection: Collection, notes: list[int] | None = None, query: str | None = None
) -> list[NoteInfo | dict[str, object]]:
    if query is not None:
        notes = find_notes(collection, query)
    if notes is None:
        raise Refusal('Must provide either "notes" or a "query"')
    # A note that isn't there answers `{}`, so the answers line up with the IDs asked for.
    return [note_info(collection, note_id) or {} for note_id in notes]


def retrieve_media_file(collection: Collection, filename: str) -> str | bool:
    path = Path(collection.media.dir()) / _media_name(filename)
    if not path.is_file():
        return False
    return base64.b64encode(path.read_bytes()).decode("ascii")


# The page's allowlist. A test checks it against the one in `packages/anki/src/client.ts`.
READ_ACTIONS: Mapping[str, Callable[..., object]] = {
    "version": version,
    "deckNames": deck_names,
    "modelNames": model_names,
    "modelFieldNames": model_field_names,
    "modelFieldDescriptions": model_field_descriptions,
    "modelTemplates": model_templates,
    "modelStyling": model_styling,
    "findNotes": find_notes,
    "notesInfo": notes_info,
    "retrieveMediaFile": retrieve_media_file,
}


def read(collection: Collection, action_name: str, params: object) -> object:
    """The answer of the read named `action_name`, or a refusal of params it doesn't take."""
    params = params or {}
    if not isinstance(params, dict):
        raise Refusal("params must be an object")
    action_function = READ_ACTIONS[action_name]
    # Stricter than AnkiConnect, which ignores a param it doesn't know.
    try:
        bound = inspect.signature(action_function).bind(collection, **params)
    except TypeError as error:
        raise Refusal(f"{action_name}: {error}") from None
    return action_function(*bound.args, **bound.kwargs)


def add_note(collection: Collection, note: NewNote) -> tuple[int, OpChanges]:
    """Answers the note's id, and what changed, for Anki's windows to redraw."""
    _refuse_media(note)
    note_type = _note_type(collection, note["modelName"])
    deck_id = collection.decks.id_for_name(note["deckName"])
    if deck_id is None:
        raise Refusal(f"deck was not found: {note['deckName']}")

    new_note = collection.new_note(note_type)
    _set_fields(new_note, note["fields"])
    # Anki keeps a tag per word, so "a b" is two.
    new_note.tags = list(
        dict.fromkeys(tag for entry in note.get("tags", []) for tag in entry.split())
    )

    allow_duplicate = note.get("options", {}).get("allowDuplicate", False)
    if not isinstance(allow_duplicate, bool):
        raise Refusal('option parameter "allowDuplicate" must be boolean')
    # Anki's own check: the first field, against notes of the same note type.
    match new_note.fields_check():
        case NoteFieldsCheckResult.EMPTY:
            raise Refusal("cannot create note because it is empty")
        case NoteFieldsCheckResult.DUPLICATE if not allow_duplicate:
            raise DuplicateRefusal("cannot create note because it is a duplicate")
        case NoteFieldsCheckResult.NORMAL | NoteFieldsCheckResult.DUPLICATE:
            changes = collection.add_note(new_note, deck_id)
            return new_note.id, changes.changes
        case _:
            raise Refusal("cannot create note for unknown reason")


def update_note_fields(collection: Collection, note: NoteUpdate) -> OpChanges:
    """Answers what changed, for Anki's windows to redraw."""
    _refuse_media(note)
    if "fields" not in note:
        raise Refusal('Must provide a "fields" or "tags" property.')
    try:
        existing = collection.get_note(NoteId(note["id"]))
    except NotFoundError:
        raise Refusal(f"Note was not found: {note['id']}") from None
    _set_fields(existing, note["fields"])
    return collection.update_note(existing)


# Its `url` and `path` stay out, so nothing here reads a file or reaches a site.
def store_media_file(
    collection: Collection, filename: str, data: str, deleteExisting: bool = True
) -> str:
    name = _media_name(filename)
    if deleteExisting and (Path(collection.media.dir()) / name).is_file():
        collection.media.trash_files([name])
    # With the name taken by different bytes, Anki stores these under a new name.
    return collection.media.write_data(name, base64.b64decode(data))


def _refuse_media(note: NewNote | NoteUpdate) -> None:
    # Each would have Anki fetch a URL or read a path, as `storeMediaFile`'s `url` and `path` would.
    attached = [key for key in ("audio", "video", "picture") if key in note]
    if attached:
        raise Refusal(f"this app takes no {', '.join(attached)} in a note")


def _set_fields(note: Note, fields: dict[str, str]) -> None:
    # AnkiConnect skips a field the note type lacks. It also matches a name regardless of case,
    # which the editor never needs.
    for name, value in fields.items():
        if name in note:
            note[name] = value


# Anki stores a media file's name in NFC, and AnkiConnect normalizes a name it is given the same
# way, so pointed Hebrew whose marks come in another order still finds the file.
def _media_name(filename: str) -> str:
    return unicodedata.normalize("NFC", Path(filename).name)


def _note_type(collection: Collection, name: str) -> NotetypeDict:
    note_type = collection.models.by_name(name)
    if note_type is None:
        raise Refusal(f"model was not found: {name}")
    return note_type


def note_info(collection: Collection, note_id: int) -> NoteInfo | None:
    """The note as `notes_info` answers it, or `None` when there is none."""
    try:
        note = collection.get_note(NoteId(note_id))
    except NotFoundError:
        return None
    note_type = note.note_type()
    assert note_type is not None
    return {
        "noteId": note.id,
        "profile": PROFILE,
        "tags": note.tags,
        "fields": {
            field["name"]: {"value": note.fields[order], "order": order}
            for order, field in enumerate(note_type["flds"])
        },
        "modelName": note_type["name"],
        "mod": note.mod,
        "cards": list(note.card_ids()),
    }
