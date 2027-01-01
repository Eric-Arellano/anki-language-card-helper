import json
import mimetypes
from collections.abc import Mapping
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from typing import cast
from urllib.parse import parse_qs, unquote, urlsplit

from hebrew_editor import api
from hebrew_editor.api_response import ApiResponse, answer_or_error
from hebrew_editor.claude.key import KeyCheck
from hebrew_editor_dev.sandbox.cards import MEDIA_PATH, card_page
from hebrew_editor_dev.sandbox.sandbox import Sandbox


class SandboxServer(ThreadingHTTPServer):
    """The add-on's answers to the page under `/api/`, Claude's replies at `/v1/messages`, the
    check of a Claude key at `/v1/models`, a reset to a scenario at `/sandbox/reset`, and a card as
    the reviewer shows it at `/sandbox/card`. Every other path is a file of `editor_build`, the
    built page, where there is one: `pnpm sandbox` serves the page from `vite dev` instead."""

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


# Only the status is read of an answer. 529 is how Anthropic says it is overloaded.
KEY_CHECK_STATUSES: dict[KeyCheck, int] = {"accepted": 200, "refused": 401, "unclear": 529}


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
            if url.path == "/v1/models":
                self._check_key()
            elif url.path == "/sandbox/card":
                self._card(parse_qs(url.query))
            elif url.path.startswith(MEDIA_PATH):
                self._media(unquote(url.path.removeprefix(MEDIA_PATH)))
            else:
                self._editor_build_file(unquote(url.path))

    def do_DELETE(self) -> None:
        self._answer_page(b"")

    def _check_key(self) -> None:
        status = KEY_CHECK_STATUSES.get(self._sandbox.key_check)
        # Hanging up without an answer is how Anthropic looks to a learner who is offline.
        if status is not None:
            self._send(status, b"{}")

    # What `bridge.py` does for the page in Anki, over HTTP.
    def _answer_page(self, body: bytes) -> None:
        headers = {name.lower(): value for name, value in self.headers.items()}
        response = self._answer_from_addon(api.ApiRequest(self.command, self.path, headers, body))
        self._send(response.status, response.content, headers=response.headers)

    def _answer_from_addon(self, request: api.ApiRequest) -> ApiResponse:
        with self._sandbox_lock:
            files = self._sandbox.addon_files
        match api.route(files, request):
            case api.OnMainThread(answer_from):
                with self._sandbox_lock:
                    return answer_or_error(lambda: answer_from(self._sandbox.collection))
            case api.InBackground(answer_apart):
                return answer_or_error(answer_apart)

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
                raise ValueError("scenario must be a name, or null for the samples alone")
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
