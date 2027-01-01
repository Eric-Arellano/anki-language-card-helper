"""The contract between the page and the add-on: every request the page makes under `/api/`, and how
each is answered. It knows nothing of how a request arrives. The cases in `tests/contract/` are its
spec.
"""

import json
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from http import HTTPStatus
from urllib.parse import urlsplit

from anki.collection import Collection

from . import dictionary, forvo
from .addon_files import AddonFiles
from .api_response import ApiResponse, AppBug
from .cards.card_preview import preview_cards
from .cards.card_types import (
    card_types_off_for_new_words,
    count_cards_in_deck,
    turn_card_type_for_new_words,
    turn_cards_in_deck,
)
from .claude.key import (
    check_saved_key,
    check_then_save_key,
    claude_access,
    read_key,
    remove_key,
)
from .claude.pass_through import forward_to_anthropic
from .draft import draft_file, read_draft, write_draft
from .notes import anki_reads, writes
from .notes.media import store_media
from .set_up.check_up import fix, read_check_up
from .set_up.setup_problem import read_setup
from .set_up.study_time import choose_study_time, read_study_time

NOTE_PATH = re.compile(r"/api/anki/notes/([^/]+)")
WORD_CARDS_PATH = re.compile(r"/api/anki/notes/([^/]+)/cards")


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

    answer: Callable[[Collection], object]


@dataclass(frozen=True)
class InBackground:
    """An answer that may be slow, and would freeze Anki on its main thread."""

    answer: Callable[[], object]


def route(files: AddonFiles, request: ApiRequest) -> OnMainThread | InBackground:
    """How to answer a request. Whoever runs the answer does so through `answer_or_error`."""
    url = urlsplit(request.path_and_query)
    body = request.body
    match request.method, url.path:
        case "GET", "/api/anki/setup":
            return OnMainThread(read_setup)
        case "POST", "/api/anki/read":
            return OnMainThread(lambda collection: anki_reads.answer(collection, _parse_json(body)))
        case "POST", "/api/anki/notes":
            return OnMainThread(lambda collection: writes.add_note(collection, _parse_json(body)))
        case "POST", "/api/anki/media":
            return OnMainThread(lambda collection: store_media(collection, _parse_json(body)))
        case "POST", "/api/anki/card-preview":
            return OnMainThread(lambda collection: preview_cards(collection, _parse_json(body)))
        case "GET", "/api/anki/card-types-off":
            return OnMainThread(card_types_off_for_new_words)
        case "POST", "/api/anki/card-types-off":
            return OnMainThread(
                lambda collection: turn_card_type_for_new_words(collection, _parse_json(body))
            )
        case "GET", "/api/anki/cards-in-deck":
            return OnMainThread(count_cards_in_deck)
        case "POST", "/api/anki/cards-in-deck":
            return OnMainThread(
                lambda collection: turn_cards_in_deck(collection, _parse_json(body))
            )
        case "GET", "/api/anki/study-time":
            return OnMainThread(read_study_time)
        case "POST", "/api/anki/study-time":
            return OnMainThread(lambda collection: choose_study_time(collection, _parse_json(body)))
        case "GET", "/api/anki/check-up":
            return OnMainThread(read_check_up)
        case "POST", "/api/anki/check-up":
            return OnMainThread(lambda collection: fix(collection, _parse_json(body)))
        case "GET", "/api/draft":
            return OnMainThread(
                lambda collection: read_draft(draft_file(files.private_folder, collection))
            )
        case "POST", "/api/draft":
            return OnMainThread(
                lambda collection: write_draft(
                    draft_file(files.private_folder, collection), _parse_draft(body)
                )
            )
        case "GET", "/api/claude/access":
            return OnMainThread(lambda _: claude_access(files.private_folder))
        case "GET", "/api/claude/key":
            return InBackground(lambda: check_saved_key(files.private_folder))
        case "POST", "/api/claude/key":
            return InBackground(
                lambda: check_then_save_key(files.private_folder, _parse_json(body))
            )
        case "DELETE", "/api/claude/key":
            return OnMainThread(lambda _: remove_key(files.private_folder))
        case "POST", "/api/claude/v1/messages":
            # The key is read each time, so a new one counts from the next click.
            return InBackground(
                lambda: forward_to_anthropic(
                    read_key(files.private_folder), request.headers, _parse_json(body)
                )
            )
        case "POST", "/api/dictionary/entries":
            return InBackground(
                lambda: dictionary.query_entries(files.dictionary_index, _parse_json(body))
            )
        case "GET", "/api/forvo/downloads":
            return InBackground(lambda: forvo.list_downloads(files.downloads))
        case "GET", "/api/forvo/downloads/file":
            return InBackground(lambda: forvo.answer_download(files.downloads, url.query))
    note_path = NOTE_PATH.fullmatch(url.path)
    if request.method == "POST" and note_path is not None:
        return OnMainThread(
            lambda collection: writes.save_note(collection, note_path[1], _parse_json(body))
        )
    word_cards_path = WORD_CARDS_PATH.fullmatch(url.path)
    if request.method == "GET" and word_cards_path is not None:
        return OnMainThread(
            lambda collection: writes.read_word_cards(collection, word_cards_path[1])
        )
    return OnMainThread(lambda _: ApiResponse(HTTPStatus.NOT_FOUND, {"details": "Not found"}))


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
