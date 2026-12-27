import json
import re
import shutil
from http import HTTPStatus
from pathlib import Path

import pytest

from hebrew_editor import anki_reads, api
from hebrew_editor.addon_files import AddonFiles
from hebrew_editor.api_response import ApiResponse
from hebrew_editor.claude_key import read_key, save_key
from hebrew_editor_dev.paths import REPO_ROOT
from hebrew_editor_dev.testing.contract import Ask, load_contract
from hebrew_editor_dev.testing.fake_anthropic import FakeAnthropic

PAGE_READS_CONTRACT = load_contract("page-reads")
PAGE_FILES_CONTRACT = load_contract("page-files")


@pytest.mark.parametrize("case", PAGE_READS_CONTRACT["cases"], ids=lambda case: case["name"])
def test_reads_keep_the_contract(ask: Ask, case: dict) -> None:
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    response = ask(request["method"], request["path"], body)

    assert {"status": response.status, "body": response.body} == case["expectedAnswer"]


@pytest.mark.parametrize("case", PAGE_FILES_CONTRACT["cases"], ids=lambda case: case["name"])
def test_requests_for_files_keep_the_contract(
    ask: Ask,
    files: AddonFiles,
    dictionary_index: Path,
    case: dict,
) -> None:
    shutil.copyfile(dictionary_index, files.dictionary_index)
    for name in PAGE_FILES_CONTRACT["downloads"]:
        (files.downloads / name).touch()
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    response = ask(request["method"], request["path"], body)

    assert {"status": response.status, "body": response.body} == case["expectedAnswer"]


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", "/api/dictionary/entries"),
        ("GET", "/api/forvo/downloads"),
        ("GET", "/api/forvo/downloads/file?filename=a.mp3"),
        ("POST", "/api/claude/v1/messages"),
        ("GET", "/api/claude/key"),
        ("POST", "/api/claude/key"),
    ],
)
def test_what_may_be_slow_is_answered_in_the_background(
    files: AddonFiles, method: str, path: str
) -> None:
    assert isinstance(api.route(files, api.ApiRequest(method, path, {}, b"")), api.InBackground)


def test_a_bug_gives_its_details_and_no_message(ask: Ask) -> None:
    response = ask("POST", "/api/dictionary/entries", b'{"lookupKeys": []}')

    assert response == ApiResponse(
        HTTPStatus.SERVICE_UNAVAILABLE,
        {"details": "The add-on has no dictionary index."},
    )


@pytest.mark.parametrize("body", [b"", b"{", b'["version"]', b"\xff"])
def test_a_read_whose_body_is_not_a_json_object_is_refused(ask: Ask, body: bytes) -> None:
    response = ask("POST", "/api/anki/read", body)

    assert response.status == HTTPStatus.BAD_REQUEST


def test_a_read_reports_params_its_action_does_not_take(
    ask: Ask,
) -> None:
    body = json.dumps({"action": "version", "params": {"query": ""}}).encode()

    assert ask("POST", "/api/anki/read", body) == ApiResponse(
        HTTPStatus.OK,
        {"result": None, "error": "version: got an unexpected keyword argument 'query'"},
    )


def test_a_read_reports_params_that_are_not_an_object(
    ask: Ask,
) -> None:
    body = json.dumps({"action": "deckNames", "params": ["Hebrew"]}).encode()

    assert ask("POST", "/api/anki/read", body) == ApiResponse(
        HTTPStatus.OK, {"result": None, "error": "params must be an object"}
    )


def test_an_unknown_request_is_not_found(ask: Ask) -> None:
    for method, path in [
        ("GET", "/api/unknown"),
        ("POST", "/api/unknown"),
        ("GET", "/api/anki/read"),
        ("GET", "/api/anki/notes/1751686072898"),
    ]:
        assert ask(method, path, b"") == ApiResponse(HTTPStatus.NOT_FOUND, {"details": "Not found"})


def test_read_actions_are_the_apps_read_allowlist() -> None:
    client = (REPO_ROOT / "packages/anki/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"const resultSchemaByReadAction = \{\n(.*?)\n\};", client, re.S)
    assert match is not None

    assert set(anki_reads.READ_ACTIONS) == set(re.findall(r"^  (\w+):", match.group(1), re.M))


def test_the_draft_is_kept_until_the_page_sends_null(
    ask: Ask,
) -> None:
    draft = {"word": "כֶּלֶב"}

    assert ask("POST", "/api/draft", json.dumps(draft).encode()).status == HTTPStatus.OK
    assert ask("GET", "/api/draft", b"") == ApiResponse(HTTPStatus.OK, draft)

    assert ask("POST", "/api/draft", b"null").status == HTTPStatus.OK
    assert ask("GET", "/api/draft", b"") == ApiResponse(HTTPStatus.OK, None)


def test_the_last_draft_is_kept_when_the_next_is_not_json(
    ask: Ask,
) -> None:
    ask("POST", "/api/draft", b'"kelev"')

    assert ask("POST", "/api/draft", b"{").status == HTTPStatus.BAD_REQUEST
    assert ask("GET", "/api/draft", b"").body == "kelev"


def pasted(key: object) -> bytes:
    return json.dumps({"key": key}).encode()


def test_a_key_the_page_sends_is_saved_checked_and_removed(
    ask: Ask, files: AddonFiles, anthropic: FakeAnthropic
) -> None:
    assert ask("GET", "/api/claude/key", b"") == ApiResponse(HTTPStatus.OK, None)

    first = ask("POST", "/api/claude/key", pasted(" sk-ant-first\n"))
    assert first == ApiResponse(HTTPStatus.OK, {"kind": "saved", "replacedAnother": False})
    assert read_key(files.private_folder) == "sk-ant-first"
    assert ask("GET", "/api/claude/access", b"").body == {"kind": "ready"}

    same = ask("POST", "/api/claude/key", pasted("sk-ant-first"))
    assert same.body == {"kind": "saved", "replacedAnother": False}
    second = ask("POST", "/api/claude/key", pasted("sk-ant-second"))
    assert second.body == {"kind": "saved", "replacedAnother": True}

    assert ask("GET", "/api/claude/key", b"") == ApiResponse(HTTPStatus.OK, "accepted")
    assert anthropic.requests[-1].headers["x-api-key"] == "sk-ant-second"

    assert ask("DELETE", "/api/claude/key", b"") == ApiResponse(HTTPStatus.OK, None)
    assert read_key(files.private_folder) is None
    assert ask("GET", "/api/claude/access", b"").body == {"kind": "noKey"}


@pytest.mark.parametrize(
    ("status", "key", "kind"),
    [
        (401, "sk-ant-mistyped", "refused"),
        (529, "sk-ant-new", "unclear"),
        (200, "not a key", "notAKey"),
    ],
)
def test_a_key_that_is_not_accepted_leaves_the_last_one(
    ask: Ask, files: AddonFiles, anthropic: FakeAnthropic, status: int, key: str, kind: str
) -> None:
    save_key(files.private_folder, "sk-ant-first")
    anthropic.status = status

    assert ask("POST", "/api/claude/key", pasted(key)) == ApiResponse(HTTPStatus.OK, {"kind": kind})
    assert read_key(files.private_folder) == "sk-ant-first"


@pytest.mark.parametrize(
    "body", [b"", b"{", pasted(5), b'{"key": "sk-ant-secret", "more": 1}', b'"sk-ant-secret"']
)
def test_a_save_of_another_shape_is_refused(
    ask: Ask, files: AddonFiles, anthropic: FakeAnthropic, body: bytes
) -> None:
    assert ask("POST", "/api/claude/key", body) == ApiResponse(
        HTTPStatus.BAD_REQUEST, {"details": "The body must be { key }"}
    )
    assert read_key(files.private_folder) is None
    assert anthropic.requests == []


def test_no_answer_or_log_holds_a_key(
    ask: Ask,
    files: AddonFiles,
    anthropic: FakeAnthropic,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    key = "sk-ant-secret"
    # Even from an Anthropic that repeats the key.
    anthropic.content = key.encode()
    answers = [
        ask("POST", "/api/claude/key", pasted(key)),
        ask("GET", "/api/claude/key", b""),
        ask("GET", "/api/claude/access", b""),
    ]
    anthropic.status = 401
    answers += [
        ask("POST", "/api/claude/key", pasted(f"{key}-mistyped")),
        ask("GET", "/api/claude/key", b""),
    ]

    def fail(_partial: Path, _file: Path) -> None:
        raise PermissionError

    anthropic.status = 200
    monkeypatch.setattr(Path, "replace", fail)
    failed = ask("POST", "/api/claude/key", pasted(f"{key}-new"))
    assert failed.status == HTTPStatus.INTERNAL_SERVER_ERROR
    answers += [failed, ask("DELETE", "/api/claude/key", b"")]

    assert all(key.encode() not in answer.content for answer in answers)
    assert "PermissionError" in caplog.text
    assert key not in caplog.text
