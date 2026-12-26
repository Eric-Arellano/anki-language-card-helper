import json
import logging
import mimetypes
import re
import shutil
from collections import deque
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock
from typing import cast
from urllib.parse import parse_qs, unquote, urlsplit

from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor import ankiconnect, api
from hebrew_editor.api_response import ApiResponse, answer_or_refusal
from hebrew_editor.claude_key import save_key
from hebrew_editor.dictionary import INDEX_FILENAME
from hebrew_editor.sandbox.cards import MEDIA_PATH, card_page
from hebrew_editor.sandbox.claude import NOTHING_QUEUED, ClaudeReply, read_reply
from hebrew_editor.sandbox.collection import (
    REPO_ROOT,
    TONE,
    NoteEdit,
    Renames,
    edit_notes,
    rename,
    seed_notes,
    starter_collection,
)

logger = logging.getLogger(__name__)

# A scenario is `tests/scenarios/<name>.json`. Its `notes` lists `notesInfo` fixtures in
# `tests/fixtures/anki/`, whose notes join the starter deck's. Its `claude` lists the replies from
# `tests/fixtures/claude/` that Claude's requests get, in order. Its `forvo` names the recordings
# the Forvo folder holds, each the tone in `tests/fixtures/media/`. Its `edit` types into notes'
# fields, each `{"id": ..., "fields": {...}}` as `updateNoteFields` takes it, and its `rename`
# renames decks, note types and the fields of the `Hebrew` note type, each `{"old": "new"}` under
# `decks`, `noteTypes` or `fields`. Both do what a learner may in Anki, to real notes, so a state
# that needs a learner's own typing is reached without a fixture no Anki returned. Its
# `missingFromAddon` lists what the add-on lacks, from `ADDON_PARTS`. Its `description` says what
# state it reaches.
SCENARIOS = REPO_ROOT / "tests" / "scenarios"

# What a scenario can leave out of the add-on. Most learners run it with no Claude key.
ADDON_PARTS = ("claudeKey", "dictionaryIndex")

# The allowlist: the reads, which the add-on shares, and the writes only the sandbox answers over
# this protocol. It is also spelled out in AGENTS.md, typed in `packages/anki/src/client.ts` and
# enforced on Bash by `.claude/hooks/anki-guard.sh`: change all four together. An action missing
# here is refused, as the guard would refuse it.
ACTIONS: Mapping[str, Callable[..., object]] = {
    **ankiconnect.READ_ACTIONS,
    "addNote": ankiconnect.add_note,
    "updateNoteFields": ankiconnect.update_note_fields,
    "storeMediaFile": ankiconnect.store_media_file,
}


def answer(collection: Collection, body: bytes) -> dict[str, object]:
    """AnkiConnect's reply to a request, which reports any failure in `error`."""
    try:
        return {"result": _run_request(collection, json.loads(body)), "error": None}
    except Exception as error:
        return {"result": None, "error": str(error)}


def _run_request(collection: Collection, request: object) -> object:
    if not isinstance(request, dict):
        raise ankiconnect.Refusal("the request must be a JSON object")
    if request.get("version") != 6:
        raise ankiconnect.Refusal("the sandbox speaks only version 6 of AnkiConnect")
    action = request.get("action")
    if not isinstance(action, str) or action not in ACTIONS:
        raise ankiconnect.Refusal(f"{action} is not on the allowlist in AGENTS.md")
    return ankiconnect.run_action(collection, ACTIONS, action, request.get("params"))


@dataclass(frozen=True)
class Scenario:
    """What a scenario sets beside the notes it seeds."""

    claude_replies: list[ClaudeReply]
    forvo_downloads: list[str]
    has_claude_key: bool = True
    has_dictionary_index: bool = True


STARTER_DECK_ALONE = Scenario(claude_replies=[], forvo_downloads=[])


class Sandbox:
    """A collection in a folder of its own, Claude's replies to come, a Forvo folder, and the
    add-on's `user_files/`, all of which a reset replaces."""

    def __init__(
        self, scenario: str | None = None, *, dictionary_index: Path | None = None
    ) -> None:
        self._dictionary_index = dictionary_index
        # The editor reads the Forvo folder from its start, so the folder outlives each reset.
        # The sandbox makes it, rather than being handed one, because a reset empties it.
        self._forvo_folder = TemporaryDirectory(prefix="forvo-downloads-")
        self.forvo_downloads = Path(self._forvo_folder.name)
        self._folder, self.collection, loaded = _open(scenario)
        self._apply(loaded)

    def reset(self, scenario: str | None = None) -> None:
        # Opened first, so a scenario that fails to load leaves the sandbox as it was.
        folder, collection, loaded = _open(scenario)
        self._close_collection()
        self._folder, self.collection = folder, collection
        self._apply(loaded)

    @property
    def addon_files(self) -> api.AddonFiles:
        folder = Path(self._folder.name)
        dictionary_index = self._dictionary_index if self._has_dictionary_index else None
        return api.AddonFiles(
            user_files=folder / "user_files",
            # Without an index, a path to none, which the add-on reports as it would in Anki.
            dictionary_index=dictionary_index or folder / INDEX_FILENAME,
            downloads=self.forvo_downloads,
        )

    def next_claude_reply(self) -> ClaudeReply:
        return self.claude_replies.popleft() if self.claude_replies else NOTHING_QUEUED

    def close(self) -> None:
        self._close_collection()
        self._forvo_folder.cleanup()

    def _apply(self, scenario: Scenario) -> None:
        self._has_dictionary_index = scenario.has_dictionary_index
        if scenario.has_claude_key:
            # Never a real one, so nothing done here can bill it.
            save_key(self.addon_files.user_files, "sandbox-placeholder-key")
        self.claude_replies = deque(scenario.claude_replies)
        for path in self.forvo_downloads.iterdir():
            path.unlink()
        for filename in scenario.forvo_downloads:
            shutil.copyfile(TONE, self.forvo_downloads / filename)

    def _close_collection(self) -> None:
        self.collection.close()
        self._folder.cleanup()


def _open(scenario: str | None) -> tuple[TemporaryDirectory[str], Collection, Scenario]:
    folder = TemporaryDirectory(prefix="anki-sandbox-")
    collection = starter_collection(Path(folder.name))
    try:
        loaded = STARTER_DECK_ALONE if scenario is None else load_scenario(collection, scenario)
    except Exception:
        collection.close()
        folder.cleanup()
        raise
    return folder, collection, loaded


def load_scenario(collection: Collection, name: str) -> Scenario:
    """Seed the scenario's notes, and return the rest of what it sets."""
    if not re.fullmatch(r"[a-z0-9-]+", name):
        raise ValueError(f"a scenario's name is lowercase words and dashes, not {name!r}")
    path = SCENARIOS / f"{name}.json"
    if not path.is_file():
        raise ValueError(f"tests/scenarios/ has no scenario {name}")
    scenario = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(scenario, dict):
        raise ValueError(f"scenario {name} is not a JSON object")
    unknown_keys = scenario.keys() - {
        "description",
        "notes",
        "claude",
        "forvo",
        "edit",
        "rename",
        "missingFromAddon",
    }
    if unknown_keys:
        raise ValueError(f"scenario {name} has unknown keys {sorted(unknown_keys)}")
    missing = _missing_from_addon(scenario.get("missingFromAddon", []))
    loaded = Scenario(
        claude_replies=[read_reply(entry) for entry in scenario.get("claude", [])],
        forvo_downloads=[_forvo_download(filename) for filename in scenario.get("forvo", [])],
        has_claude_key="claudeKey" not in missing,
        has_dictionary_index="dictionaryIndex" not in missing,
    )
    edits = [_note_edit(entry) for entry in scenario.get("edit", [])]
    renames = _renames(scenario.get("rename", {}))
    for fixture in scenario.get("notes", []):
        seed_notes(collection, fixture)
    # After seeding, so an edit can change a fixture's note. Renames come last, since fixtures and
    # edits name the deck, the note type and its fields as the starter deck has them.
    edit_notes(collection, edits)
    rename(collection, renames)
    return loaded


def _note_edit(entry: object) -> NoteEdit:
    if not isinstance(entry, dict) or entry.keys() != {"id", "fields"}:
        raise ValueError(f'an edit is {{"id": ..., "fields": ...}}, not {entry!r}')
    note_id, fields = entry["id"], entry["fields"]
    if not isinstance(note_id, int) or not isinstance(fields, dict):
        raise ValueError(f"an edit's id is a number and its fields an object, not {entry!r}")
    if not all(isinstance(text, str) for pair in fields.items() for text in pair):
        raise ValueError(f"an edit's fields are each a name and its text, not {fields!r}")
    return NoteEdit(NoteId(note_id), fields)


def _renames(entry: object) -> Renames:
    if not isinstance(entry, dict) or not entry.keys() <= {"decks", "noteTypes", "fields"}:
        raise ValueError(f"a rename holds only decks, noteTypes and fields, not {entry!r}")
    for names in entry.values():
        if not isinstance(names, dict) or not all(
            isinstance(name, str) for pair in names.items() for name in pair
        ):
            raise ValueError(f'a rename is {{"old name": "new name"}}, not {names!r}')
    return Renames(
        decks=entry.get("decks", {}),
        note_types=entry.get("noteTypes", {}),
        fields=entry.get("fields", {}),
    )


def _missing_from_addon(entry: object) -> list[str]:
    if not isinstance(entry, list) or not all(part in ADDON_PARTS for part in entry):
        raise ValueError(f"missingFromAddon lists parts from {ADDON_PARTS}, not {entry!r}")
    return entry


def _forvo_download(filename: object) -> str:
    if not isinstance(filename, str) or Path(filename).name != filename:
        raise ValueError(f"a Forvo download is a file name, not {filename!r}")
    return filename


class SandboxServer(ThreadingHTTPServer):
    """The add-on's answers to the page under `/api/`, AnkiConnect's protocol at `/`, Claude's
    replies at `/v1/messages`, a reset to a scenario at `/sandbox/reset`, and a card as the reviewer
    shows it at `/sandbox/card`. Every other path is a file of `editor_build`, the built page, where
    there is one: `pnpm sandbox` serves the page from `vite dev` instead."""

    def __init__(
        self, sandbox: Sandbox, port: int = 0, *, editor_build: Path | None = None
    ) -> None:
        super().__init__(("127.0.0.1", port), _Handler)
        self.sandbox = sandbox
        self.editor_build = editor_build
        # Held by whatever uses the sandbox, because a collection is not safe to share between
        # threads. Only the add-on's background answers go without: they never touch the
        # collection, and one that asks Claude waits for this server to answer `/v1/messages`.
        self.sandbox_lock = Lock()

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_port}"


class _Handler(BaseHTTPRequestHandler):
    # Only a failed request is logged: `pnpm sandbox` shares the terminal with `vite dev`, and
    # the editor sends several requests a keystroke.
    def log_request(self, code: int | str = "-", size: int | str = "-") -> None:
        if isinstance(code, HTTPStatus | int) and code >= HTTPStatus.BAD_REQUEST:
            super().log_request(code, size)

    @property
    def _sandbox(self) -> Sandbox:
        return cast(SandboxServer, self.server).sandbox

    @property
    def _sandbox_lock(self) -> Lock:
        return cast(SandboxServer, self.server).sandbox_lock

    def do_POST(self) -> None:
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        # The SDK asks for `/v1/messages?beta=true`.
        path = urlsplit(self.path).path
        if path.startswith("/api/"):
            self._answer_page(body)
            return
        with self._sandbox_lock:
            self._answer_post(path, body)

    def _answer_post(self, path: str, body: bytes) -> None:
        match path:
            case "/":
                # AnkiConnect answers a refusal with a 200 too.
                self._reply(HTTPStatus.OK, answer(self._sandbox.collection, body))
            # The request is not read: the reply is the next one queued, whatever was asked.
            case "/v1/messages":
                reply = self._sandbox.next_claude_reply()
                # The SDK retries a 429 or a 5xx, which here would only take the next reply in the
                # queue.
                self._send(reply.status, reply.body, headers={"x-should-retry": "false"})
            case "/sandbox/reset":
                self._reset(body)
            case _:
                self._reply(HTTPStatus.NOT_FOUND, {"error": f"no route {self.path}"})

    def do_GET(self) -> None:
        url = urlsplit(self.path)
        if url.path.startswith("/api/"):
            self._answer_page(b"")
            return
        with self._sandbox_lock:
            if url.path == "/sandbox/card":
                self._card(parse_qs(url.query))
            elif url.path.startswith(MEDIA_PATH):
                self._media(unquote(url.path.removeprefix(MEDIA_PATH)))
            else:
                self._editor_build_file(unquote(url.path))

    # What `bridge.py` does for the page in Anki, over HTTP.
    def _answer_page(self, body: bytes) -> None:
        headers = {name.lower(): value for name, value in self.headers.items()}
        try:
            response = self._answer_from_addon(
                api.ApiRequest(self.command, self.path, headers, body)
            )
        except Exception:
            logger.exception("Failed to answer the page")
            response = ApiResponse(HTTPStatus.INTERNAL_SERVER_ERROR, {"message": "Internal Error"})
        if isinstance(response.body, bytes):
            content = response.body
        else:
            content = json.dumps(response.body).encode()
        self._send(response.status, content, headers=response.headers)

    def _answer_from_addon(self, request: api.ApiRequest) -> ApiResponse:
        with self._sandbox_lock:
            files = self._sandbox.addon_files
        match api.route(files, request):
            case api.OnMainThread(answer_from):
                with self._sandbox_lock:
                    return answer_or_refusal(lambda: answer_from(self._sandbox.collection))
            case api.InBackground(answer_apart):
                return answer_or_refusal(answer_apart)

    # `?word=<word>&card=<card type>&side=front|back`, and `typed=` for what the learner typed.
    def _card(self, query: dict[str, list[str]]) -> None:
        try:
            word, card_type, side = (query.get(key, [""])[0] for key in ("word", "card", "side"))
            if side != "front" and side != "back":
                raise ValueError("side is front or back")
            page = card_page(
                self._sandbox.collection,
                word,
                card_type,
                side,
                query.get("typed", [""])[0],
            )
        except ValueError as error:
            self._reply(HTTPStatus.BAD_REQUEST, {"error": str(error)})
            return
        self._send(
            HTTPStatus.OK, page.encode(), headers={"content-type": "text/html; charset=utf-8"}
        )

    def _media(self, filename: str) -> None:
        folder = Path(self._sandbox.collection.media.dir())
        # A name alone, so a request never reads outside the media folder.
        path = folder / filename
        if Path(filename).name != filename or not path.is_file():
            self._reply(HTTPStatus.NOT_FOUND, {"error": f"no media file {filename}"})
            return
        self._send_file(path)

    def _editor_build_file(self, url_path: str) -> None:
        build = cast(SandboxServer, self.server).editor_build
        if build is not None:
            path = (build / (url_path.lstrip("/") or "index.html")).resolve()
            # A request never reads outside the build.
            if path.is_relative_to(build.resolve()) and path.is_file():
                self._send_file(path)
                return
        self._reply(HTTPStatus.NOT_FOUND, {"error": f"no route {self.path}"})

    def _reset(self, body: bytes) -> None:
        try:
            request = json.loads(body or b"{}")
            if not isinstance(request, dict):
                raise ValueError("the body must be a JSON object")
            scenario = request.get("scenario")
            if scenario is not None and not isinstance(scenario, str):
                raise ValueError("scenario must be a name, or null for the starter deck alone")
            self._sandbox.reset(scenario)
        # An `OSError` is a fixture the scenario names that isn't there.
        except (ValueError, OSError) as error:
            self._reply(HTTPStatus.BAD_REQUEST, {"error": str(error)})
            return
        self._reply(HTTPStatus.OK, {"scenario": scenario})

    def _reply(self, status: HTTPStatus, body: dict[str, object]) -> None:
        self._send(status, json.dumps(body).encode())

    def _send_file(self, path: Path) -> None:
        content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        self._send(HTTPStatus.OK, path.read_bytes(), headers={"content-type": content_type})

    # `headers` are by lowercase name.
    def _send(self, status: int, body: bytes, *, headers: Mapping[str, str] | None = None) -> None:
        self.send_response(status)
        for name, value in {"content-type": "application/json", **(headers or {})}.items():
            self.send_header(name, value)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
