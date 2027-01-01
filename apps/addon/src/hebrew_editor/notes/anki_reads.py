"""What the page may ask Anki for by name. Nothing here writes.

The names, params and answers are AnkiConnect's, though the add-on never calls it, because
`packages/anki/src/client.ts` reads this and the AnkiConnect in my own Anki with the same code.
"""

import base64
import inspect
import unicodedata
from collections.abc import Callable, Mapping
from http import HTTPStatus
from pathlib import Path
from typing import TypedDict

from anki.collection import Collection
from anki.errors import NotFoundError
from anki.models import NotetypeDict
from anki.notes import NoteId

from ..api_response import AppBug


class Refusal(Exception):
    """The read can't be answered, for a reason the page gets as the reply's `error`."""


class FieldInfo(TypedDict):
    value: str
    # The field's place in its note type.
    order: int


class NoteInfo(TypedDict):
    noteId: int
    modelName: str
    # Seconds since the epoch.
    mod: int
    fields: dict[str, FieldInfo]


class ReadReply(TypedDict):
    """AnkiConnect's envelope, so a refusal is its `error` rather than an HTTP error."""

    result: object
    error: str | None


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


def find_notes(collection: Collection, query: str) -> list[int]:
    return list(collection.find_notes(query))


def notes_info(collection: Collection, notes: list[int]) -> list[NoteInfo | dict[str, object]]:
    # A note that isn't there answers `{}`, so the answers line up with the IDs asked for.
    return [_note_info(collection, note_id) or {} for note_id in notes]


def retrieve_media_file(collection: Collection, filename: str) -> str | bool:
    # Anki stores a file's name in NFC, so pointed Hebrew whose marks come in another order still
    # finds the file.
    name = unicodedata.normalize("NFC", Path(filename).name)
    path = Path(collection.media.dir()) / name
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


def answer(collection: Collection, request: object) -> ReadReply:
    match request:
        case {"action": str(action_name), **rest} if rest.keys() <= {"params"}:
            pass
        case _:
            raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { action, params }")
    if action_name not in READ_ACTIONS:
        raise AppBug(HTTPStatus.FORBIDDEN, f"{action_name} is not a read this app may ask Anki for")

    try:
        return {"result": read(collection, action_name, rest.get("params")), "error": None}
    # Any failure goes in `error`, such as a search Anki can't parse.
    except Exception as error:
        return {"result": None, "error": str(error)}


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


def _note_type(collection: Collection, name: str) -> NotetypeDict:
    note_type = collection.models.by_name(name)
    if note_type is None:
        raise Refusal(f"model was not found: {name}")
    return note_type


def _note_info(collection: Collection, note_id: int) -> NoteInfo | None:
    try:
        note = collection.get_note(NoteId(note_id))
    except NotFoundError:
        return None
    note_type = note.note_type()
    assert note_type is not None
    return {
        "noteId": note.id,
        "modelName": note_type["name"],
        "mod": note.mod,
        "fields": {
            field["name"]: {"value": note.fields[order], "order": order}
            for order, field in enumerate(note_type["flds"])
        },
    }
