import json
import re
import shutil
from collections.abc import Callable
from http import HTTPStatus
from pathlib import Path

import pytest

from hebrew_editor import ankiconnect, api
from hebrew_editor.api_response import ApiResponse
from hebrew_editor.sandbox.collection import REPO_ROOT

CONTRACTS = REPO_ROOT / "tests" / "contract"
PAGE_READS_CONTRACT = json.loads((CONTRACTS / "page-reads.json").read_text(encoding="utf-8"))
PAGE_FILES_CONTRACT = json.loads((CONTRACTS / "page-files.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", PAGE_READS_CONTRACT["cases"], ids=lambda case: case["name"])
def test_reads_keep_the_contract_they_share_with_the_node_server(
    ask: Callable[[str, str, bytes], ApiResponse], case: dict
) -> None:
    request = case["request"]
    body = json.dumps(request["body"]).encode() if "body" in request else b""

    response = ask(request["method"], request["path"], body)

    assert {"status": response.status, "body": response.body} == case["expectedAnswer"]


@pytest.mark.parametrize("case", PAGE_FILES_CONTRACT["cases"], ids=lambda case: case["name"])
def test_requests_for_files_keep_the_contract_they_share_with_the_node_server(
    ask: Callable[[str, str, bytes], ApiResponse],
    files: api.AddonFiles,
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
    ],
)
def test_what_may_be_slow_is_answered_in_the_background(
    files: api.AddonFiles, method: str, path: str
) -> None:
    assert isinstance(api.route(files, api.ApiRequest(method, path, {}, b"")), api.InBackground)


def test_a_refusal_gives_its_details(ask: Callable[[str, str, bytes], ApiResponse]) -> None:
    response = ask("POST", "/api/dictionary/entries", b'{"lookupKeys": []}')

    assert response == ApiResponse(
        HTTPStatus.SERVICE_UNAVAILABLE,
        {
            "message": "This app can't look words up in Wiktionary yet. "
            "Send the details to whoever set up the app for you.",
            "details": "The add-on has no dictionary index.",
        },
    )


@pytest.mark.parametrize("body", [b"", b"{", b'["version"]', b"\xff"])
def test_a_read_whose_body_is_not_a_json_object_is_refused(
    ask: Callable[[str, str, bytes], ApiResponse], body: bytes
) -> None:
    response = ask("POST", "/api/anki/read", body)

    assert response.status == HTTPStatus.BAD_REQUEST


def test_a_read_reports_params_its_action_does_not_take(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    body = json.dumps({"action": "version", "params": {"query": ""}}).encode()

    assert ask("POST", "/api/anki/read", body) == ApiResponse(
        HTTPStatus.OK,
        {"result": None, "error": "version: got an unexpected keyword argument 'query'"},
    )


def test_a_read_reports_params_that_are_not_an_object(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    body = json.dumps({"action": "deckNames", "params": ["Hebrew"]}).encode()

    assert ask("POST", "/api/anki/read", body) == ApiResponse(
        HTTPStatus.OK, {"result": None, "error": "params must be an object"}
    )


def test_an_unknown_request_is_not_found(ask: Callable[[str, str, bytes], ApiResponse]) -> None:
    for method, path in [
        ("GET", "/api/unknown"),
        ("POST", "/api/unknown"),
        ("GET", "/api/anki/read"),
        ("GET", "/api/anki/notes/1751686072898"),
    ]:
        assert ask(method, path, b"") == ApiResponse(HTTPStatus.NOT_FOUND, {"message": "Not found"})


def test_read_actions_are_the_apps_read_allowlist() -> None:
    client = (REPO_ROOT / "packages/anki/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"const READ_ACTIONS = \[\n(.*?)\n\]", client, re.S)
    assert match is not None

    assert set(ankiconnect.READ_ACTIONS) == set(re.findall(r"'(\w+)'", match.group(1)))


def test_the_draft_is_kept_until_the_page_sends_null(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    draft = {"word": "כֶּלֶב"}

    assert ask("POST", "/api/draft", json.dumps(draft).encode()).status == HTTPStatus.OK
    assert ask("GET", "/api/draft", b"") == ApiResponse(HTTPStatus.OK, draft)

    assert ask("POST", "/api/draft", b"null").status == HTTPStatus.OK
    assert ask("GET", "/api/draft", b"") == ApiResponse(HTTPStatus.OK, None)


def test_the_last_draft_is_kept_when_the_next_is_not_json(
    ask: Callable[[str, str, bytes], ApiResponse],
) -> None:
    ask("POST", "/api/draft", b'"kelev"')

    assert ask("POST", "/api/draft", b"{").status == HTTPStatus.BAD_REQUEST
    assert ask("GET", "/api/draft", b"").body == "kelev"
