"""The contract between the page and the add-on: every request the page makes under `/api/`, and how
each is answered. It knows nothing of how a request arrives. The cases in `tests/contract/` are its
spec.
"""

import json
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from http import HTTPStatus
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from anki.collection import Collection

from . import anki_reads, dictionary, forvo, writes
from .addon_files import AddonFiles
from .api_response import ApiResponse, AppBug
from .card_types import card_types_off, turn_card_type
from .claude_key import (
    check_saved_key,
    check_then_save_key,
    claude_access,
    read_key,
    remove_key,
)
from .claude_pass_through import forward_to_anthropic
from .draft import draft_file, read_draft, write_draft
from .setup_check import read_setup
from .study_time import choose_study_time, read_study_time

NOTE_PATH = re.compile(r"/api/anki/notes/([^/]+)")


@dataclass(frozen=True)
class ApiRequest:
    method: str
    path_and_query: str
    # By lowercase name.
    headers: Mapping[str, str]
    body: bytes


@dataclass(frozen=True)
class OnMainThread:
    """An answer given at once, on the only thread that may touch the collection."""

    answer: Callable[[Collection], ApiResponse]


@dataclass(frozen=True)
class InBackground:
    """An answer that may be slow, and would freeze Anki on its main thread."""

    answer: Callable[[], ApiResponse]


def route(files: AddonFiles, request: ApiRequest) -> OnMainThread | InBackground:
    """How to answer a request. An answer raises `LearnerFacingError` or `AppBug` to refuse it."""
    url = urlsplit(request.path_and_query)
    body = request.body
    match request.method, url.path:
        case "GET", "/api/anki/setup":
            return OnMainThread(
                lambda collection: ApiResponse(HTTPStatus.OK, read_setup(collection))
            )
        case "POST", "/api/anki/read":
            return OnMainThread(lambda collection: _answer_anki_read(collection, _parse_json(body)))
        case "POST", "/api/anki/notes":
            return OnMainThread(lambda collection: writes.add_note(collection, _parse_json(body)))
        case "POST", "/api/anki/media":
            return OnMainThread(
                lambda collection: writes.store_media(collection, _parse_json(body))
            )
        case "GET", "/api/anki/card-types-off":
            return OnMainThread(
                lambda collection: ApiResponse(HTTPStatus.OK, card_types_off(collection))
            )
        case "POST", "/api/anki/card-types-off":
            return OnMainThread(lambda collection: _turn_card_type(collection, _parse_json(body)))
        case "GET", "/api/anki/study-time":
            return OnMainThread(
                lambda collection: ApiResponse(HTTPStatus.OK, read_study_time(collection))
            )
        case "POST", "/api/anki/study-time":
            return OnMainThread(lambda collection: choose_study_time(collection, _parse_json(body)))
        case "GET", "/api/draft":
            return OnMainThread(lambda collection: _answer_draft(collection, files.private_folder))
        case "POST", "/api/draft":
            return OnMainThread(
                lambda collection: _keep_draft(collection, files.private_folder, body)
            )
        case "GET", "/api/claude/access":
            return OnMainThread(
                lambda _: ApiResponse(HTTPStatus.OK, claude_access(files.private_folder))
            )
        case "GET", "/api/claude/key":
            return InBackground(
                lambda: ApiResponse(HTTPStatus.OK, check_saved_key(files.private_folder))
            )
        case "POST", "/api/claude/key":
            return InBackground(lambda: _save_key(files.private_folder, _parse_json(body)))
        case "DELETE", "/api/claude/key":
            return OnMainThread(lambda _: _remove_key(files.private_folder))
        case "POST", "/api/claude/v1/messages":
            # The key is read each time, so a new one counts from the next click.
            return InBackground(
                lambda: forward_to_anthropic(
                    read_key(files.private_folder), request.headers, _parse_json(body)
                )
            )
        case "POST", "/api/dictionary/entries":
            return InBackground(
                lambda: _answer_dictionary_query(files.dictionary_index, _parse_json(body))
            )
        case "GET", "/api/forvo/downloads":
            return InBackground(
                lambda: ApiResponse(HTTPStatus.OK, forvo.list_downloads(files.downloads))
            )
        case "GET", "/api/forvo/downloads/file":
            return InBackground(lambda: _answer_forvo_file(files.downloads, url.query))
    note_path = NOTE_PATH.fullmatch(url.path)
    if request.method == "POST" and note_path is not None:
        return OnMainThread(
            lambda collection: writes.save_note(collection, note_path[1], _parse_json(body))
        )
    return OnMainThread(lambda _: ApiResponse(HTTPStatus.NOT_FOUND, {"details": "Not found"}))


def _turn_card_type(collection: Collection, body: object) -> ApiResponse:
    match body:
        case {"cardType": str(card_type), "on": bool(on), **rest} if not rest:
            turn_card_type(collection, card_type, on=on)
            return ApiResponse(HTTPStatus.OK, None)
    raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { cardType, on }")


def _answer_draft(collection: Collection, private_folder: Path) -> ApiResponse:
    return ApiResponse(HTTPStatus.OK, read_draft(draft_file(private_folder, collection)))


def _keep_draft(collection: Collection, private_folder: Path, body: bytes) -> ApiResponse:
    write_draft(draft_file(private_folder, collection), _parse_draft(body))
    return ApiResponse(HTTPStatus.OK, None)


def _save_key(private_folder: Path, body: object) -> ApiResponse:
    match body:
        case {"key": str(pasted), **rest} if not rest:
            return ApiResponse(HTTPStatus.OK, check_then_save_key(private_folder, pasted))
    raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { key }")


def _remove_key(private_folder: Path) -> ApiResponse:
    remove_key(private_folder)
    return ApiResponse(HTTPStatus.OK, None)


def _answer_dictionary_query(index: Path, query: object) -> ApiResponse:
    return ApiResponse(HTTPStatus.OK, dictionary.query_entries(index, query))


def _answer_forvo_file(downloads: Path, query: str) -> ApiResponse:
    filename = parse_qs(query).get("filename", [None])[0]
    if filename is None:
        raise AppBug(HTTPStatus.BAD_REQUEST, "filename is required")
    content = forvo.read_download(downloads, filename)
    return ApiResponse(HTTPStatus.OK, content, headers={"content-type": "audio/mpeg"})


# Text that isn't JSON is `None`, which every write and read refuses as the wrong shape.
def _parse_json(body: bytes) -> object:
    try:
        return json.loads(body)
    except ValueError:
        return None


# Refused rather than read as `None`, which would drop the last draft.
def _parse_draft(body: bytes) -> object:
    try:
        return json.loads(body)
    except ValueError:
        raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be JSON") from None


# The reply is AnkiConnect's envelope, as `anki_reads.py` explains, so a refusal is its `error`
# rather than an HTTP error.
def _answer_anki_read(collection: Collection, request: object) -> ApiResponse:
    match request:
        case {"action": str(action), **rest} if rest.keys() <= {"params"}:
            pass
        case _:
            raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { action, params }")
    if action not in anki_reads.READ_ACTIONS:
        raise AppBug(HTTPStatus.FORBIDDEN, f"{action} is not a read this app may ask Anki for")

    try:
        result = anki_reads.read(collection, action, rest.get("params"))
    # Any failure goes in `error`, such as a search Anki can't parse.
    except Exception as error:
        return ApiResponse(HTTPStatus.OK, {"result": None, "error": str(error)})
    return ApiResponse(HTTPStatus.OK, {"result": result, "error": None})
