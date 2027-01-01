import json
import threading
import urllib.error
import urllib.request
from collections.abc import Generator, Iterator
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import quote

import pytest

from hebrew_editor.claude import anthropic_api
from hebrew_editor_dev.paths import CLAUDE_FIXTURES, TONE
from hebrew_editor_dev.sandbox import scenario as scenario_module
from hebrew_editor_dev.sandbox.claude_replies import NOTHING_QUEUED
from hebrew_editor_dev.sandbox.collection import picture_fixtures
from hebrew_editor_dev.sandbox.sandbox import Sandbox
from hebrew_editor_dev.sandbox.server import SandboxServer
from hebrew_editor_dev.testing.contract import load_contract

BAYIT_QUERY = '"note:Hebrew" "Word:*בית*"'


@contextmanager
def serving(server: SandboxServer) -> Generator[str]:
    """Serves at the URL it gives, then closes the server and its sandbox."""
    # `shutdown` waits for the next poll, which by default is half a second for every test.
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
    with server.sandbox, server:
        thread.start()
        yield server.url
        server.shutdown()
        thread.join()


@pytest.fixture
def sandbox_url(dictionary_index: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[str]:
    server = SandboxServer(Sandbox(dictionary_index=dictionary_index))
    # As the sandbox's own `main` does.
    monkeypatch.setattr(anthropic_api, "ORIGIN", server.url)
    with serving(server) as url:
        yield url


def post(url: str, body: bytes) -> tuple[int, object]:
    status, _, reply = post_with_headers(url, body)
    return status, reply


def post_with_headers(url: str, body: bytes) -> tuple[int, dict[str, str], object]:
    request = urllib.request.Request(url, data=body, method="POST")
    try:
        with urllib.request.urlopen(request) as response:
            return response.status, dict(response.headers), json.load(response)
    except urllib.error.HTTPError as error:
        return error.code, dict(error.headers), json.load(error)


def find_notes(sandbox_url: str, query: str) -> list[int]:
    request = {"action": "findNotes", "params": {"query": query}}
    status, reply = post(sandbox_url + "/api/anki/read", json.dumps(request).encode())
    assert status == 200
    assert isinstance(reply, dict)
    assert reply["error"] is None
    return reply["result"]


def test_server_resets_to_a_scenario_and_back_to_the_samples_alone(sandbox_url: str) -> None:
    assert find_notes(sandbox_url, BAYIT_QUERY) == []

    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": "bayit"}') == (
        200,
        {"scenario": "bayit"},
    )

    assert len(find_notes(sandbox_url, BAYIT_QUERY)) == 5

    assert post(sandbox_url + "/sandbox/reset", b'{"scenario": null}') == (200, {"scenario": None})

    assert find_notes(sandbox_url, BAYIT_QUERY) == []


def test_server_replays_claude_where_the_sdk_asks_and_forbids_a_retry(sandbox_url: str) -> None:
    post(sandbox_url + "/sandbox/reset", b'{"scenario": "claude-spend-cap"}')

    status, headers, reply = post_with_headers(sandbox_url + "/v1/messages?beta=true", b"{}")

    assert status == 429
    assert headers["x-should-retry"] == "false"
    assert reply == json.loads(
        (CLAUDE_FIXTURES / "spend-cap-reached.json").read_text(encoding="utf-8")
    )


def test_server_answers_claude_with_an_error_once_nothing_is_queued(sandbox_url: str) -> None:
    assert post(sandbox_url + "/v1/messages?beta=true", b"{}") == (
        400,
        json.loads(NOTHING_QUEUED.body),
    )


@pytest.mark.parametrize(
    ("body", "error"),
    [
        (b'{"scenario": 5}', "scenario must be a name, or null for the samples alone"),
        (b'["bayit"]', "the body must be a JSON object"),
    ],
)
def test_server_refuses_a_reset_that_names_no_scenario(
    sandbox_url: str, body: bytes, error: str
) -> None:
    assert post(sandbox_url + "/sandbox/reset", body) == (400, {"error": error})


def test_server_refuses_a_reset_to_a_scenario_that_names_a_missing_fixture(
    sandbox_url: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "odd.json").write_text('{"notes": ["missing.json"]}', encoding="utf-8")
    monkeypatch.setattr(scenario_module, "SCENARIOS", tmp_path)

    status, reply = post(sandbox_url + "/sandbox/reset", b'{"scenario": "odd"}')

    assert status == 400
    assert isinstance(reply, dict)
    assert "missing.json" in reply["error"]


def test_server_adds_a_note_for_the_page(sandbox_url: str) -> None:
    status, note = post(
        sandbox_url + "/api/anki/notes",
        json.dumps(
            {
                "fields": {"Word": "דג"},
                "allowDuplicate": False,
                "cardTypesToSuspend": [],
                "otherNotes": [],
            }
        ).encode(),
    )

    assert status == 200
    assert isinstance(note, dict)
    assert find_notes(sandbox_url, "Word:דג") == [note["noteId"]]


@pytest.mark.parametrize(
    ("path", "body", "answer"),
    [
        (
            "/api/anki/read",
            b'{"action": "deleteNotes"}',
            (403, {"details": "deleteNotes is not a read this app may ask Anki for"}),
        ),
        (
            "/api/dictionary/entries",
            b"{}",
            (400, {"details": "The body must be { lookupKeys } or { defectiveKeys }"}),
        ),
    ],
    ids=["at once", "in the background"],
)
def test_server_tells_the_page_why_it_refused(
    sandbox_url: str, path: str, body: bytes, answer: tuple[int, object]
) -> None:
    assert post(sandbox_url + path, body) == answer


def test_server_sends_the_page_a_forvo_download(sandbox_url: str) -> None:
    post(sandbox_url + "/sandbox/reset", b'{"scenario": "forvo-lalechet"}')
    filename = "pronunciation_he_הלך.mp3"

    assert get(f"{sandbox_url}/api/forvo/downloads/file?filename={quote(filename)}") == (
        200,
        "audio/mpeg",
        TONE.read_bytes(),
    )


def test_server_replays_claude_through_the_addons_pass_through(sandbox_url: str) -> None:
    post(sandbox_url + "/sandbox/reset", b'{"scenario": "claude-examples-sefer"}')
    asked = load_contract("claude-pass-through")["request"]
    request = urllib.request.Request(
        sandbox_url + "/api/claude/v1/messages",
        data=json.dumps(asked["body"]).encode(),
        headers=asked["headers"],
    )

    with urllib.request.urlopen(request) as response:
        assert response.read() == (CLAUDE_FIXTURES / "examples-sefer.json").read_bytes()


@pytest.mark.parametrize(
    ("scenario", "check"),
    [
        (None, "accepted"),
        ("claude-key-refused", "refused"),
        ("claude-key-unreachable", "unreachable"),
        ("claude-key-unclear", "unclear"),
    ],
)
def test_server_checks_a_key_as_the_scenario_says(
    sandbox_url: str, scenario: str | None, check: str
) -> None:
    post(sandbox_url + "/sandbox/reset", json.dumps({"scenario": scenario}).encode())

    assert json.loads(get(sandbox_url + "/api/claude/key")[2]) == check


def test_server_removes_the_key(sandbox_url: str) -> None:
    request = urllib.request.Request(sandbox_url + "/api/claude/key", method="DELETE")

    with urllib.request.urlopen(request) as response:
        assert response.status == 200
    assert json.loads(get(sandbox_url + "/api/claude/key")[2]) is None


@pytest.fixture
def editor_build_url(tmp_path: Path) -> Iterator[str]:
    """The sandbox serving a page of two files, beside a file that isn't the page's."""
    build = tmp_path / "build"
    (build / "_app").mkdir(parents=True)
    (build / "index.html").write_text("<!doctype html>", encoding="utf-8")
    (build / "_app" / "start.js").write_text("start()", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("secret", encoding="utf-8")
    with serving(SandboxServer(Sandbox(), editor_build=build)) as url:
        yield url


def test_server_serves_the_built_page(editor_build_url: str) -> None:
    status, content_type, page = get(editor_build_url + "/")

    assert (status, content_type, page) == (200, "text/html", b"<!doctype html>")
    assert get(editor_build_url + "/_app/start.js")[::2] == (200, b"start()")


@pytest.mark.parametrize("path", ["/missing.js", "/_app", "/..%2Fsecret.txt", "/%2Fetc%2Fhosts"])
def test_server_serves_nothing_outside_the_built_page(editor_build_url: str, path: str) -> None:
    assert get(editor_build_url + path)[0] == 404


def test_server_serves_no_page_without_a_build(sandbox_url: str) -> None:
    assert get(sandbox_url + "/")[0] == 404


def get(url: str) -> tuple[int, str, bytes]:
    try:
        with urllib.request.urlopen(url) as response:
            return response.status, response.headers["Content-Type"], response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.headers["Content-Type"], error.read()


def test_server_shows_a_card(sandbox_url: str) -> None:
    status, content_type, page = get(
        sandbox_url + f"/sandbox/card?word={quote('כלב')}&card=Writing&side=back&typed=x"
    )

    assert (status, content_type) == (200, "text/html; charset=utf-8")
    assert b"<span class=typeBad>x</span>" in page


@pytest.mark.parametrize(
    ("query", "error"),
    [
        (f"word={quote('כלב')}&card=Reading&side=top", "side is front or back"),
        (
            f"word={quote('חתול')}&card=Reading&side=front",
            "the collection has 0 notes of חתול, not one",
        ),
    ],
)
def test_server_refuses_a_card_it_cannot_show(sandbox_url: str, query: str, error: str) -> None:
    status, _, reply = get(f"{sandbox_url}/sandbox/card?{query}")

    assert (status, json.loads(reply)) == (400, {"error": error})


def test_server_serves_a_picture_a_card_names(sandbox_url: str) -> None:
    picture = picture_fixtures()[0]

    status, content_type, body = get(f"{sandbox_url}/sandbox/media/{quote(picture.name)}")

    assert (status, content_type, body) == (200, "image/jpeg", picture.read_bytes())


@pytest.mark.parametrize("name", ["missing.jpg", "..%2Fcollection.anki2"])
def test_server_serves_nothing_outside_the_media_folder(sandbox_url: str, name: str) -> None:
    status, _, _ = get(f"{sandbox_url}/sandbox/media/{name}")

    assert status == 404
