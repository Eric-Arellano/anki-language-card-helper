import json
import re

import pytest

from hebrew_editor import anthropic_api
from hebrew_editor.api_response import ApiResponse
from hebrew_editor.claude_pass_through import forward_to_anthropic
from hebrew_editor.sandbox.claude import CLAUDE_FIXTURES
from hebrew_editor.sandbox.collection import REPO_ROOT
from hebrew_editor.sandbox.fake_anthropic import FakeAnthropic

CONTRACT = json.loads(
    (REPO_ROOT / "tests" / "contract" / "claude-pass-through.json").read_text(encoding="utf-8")
)
# What every HTTP request says of itself.
TRANSPORT_HEADERS = {"accept-encoding", "connection", "content-length", "host", "user-agent"}


@pytest.mark.parametrize("case", CONTRACT["cases"], ids=lambda case: case["name"])
def test_forwards_by_the_contract_it_shares_with_the_node_server(
    anthropic: FakeAnthropic, monkeypatch: pytest.MonkeyPatch, case: dict
) -> None:
    replaced = case.get("request", {})
    headers = CONTRACT["request"]["headers"] | replaced.get("headers", {})
    body = CONTRACT["request"]["body"] | replaced.get("body", {})
    reply = case.get("anthropicReply")
    if reply == "unreachable":
        monkeypatch.setattr(anthropic_api, "ORIGIN", "http://127.0.0.1:1")
    elif reply is not None:
        anthropic.status = reply["status"]
        anthropic.headers = reply["headers"]
        if reply["bodyFixture"] is not None:
            anthropic.content = (CLAUDE_FIXTURES / reply["bodyFixture"]).read_bytes()

    response = forward_to_anthropic(case.get("apiKey", CONTRACT["apiKey"]), headers, body)

    expected = case["expectedAnswer"]
    assert response.status == expected["status"]
    if "error" in expected:
        assert isinstance(response.body, dict)
        assert response.body["error"]["type"] == expected["error"]
    else:
        assert response == ApiResponse(
            expected["status"], anthropic.content, headers=expected["headers"]
        )

    if reply is None or reply == "unreachable":
        assert anthropic.requests == []
        return
    [sent] = anthropic.requests
    assert sent.method == "POST"
    assert sent.path == CONTRACT["expectedForwarded"]["url"].removeprefix(
        "https://api.anthropic.com"
    )
    assert {
        name: value for name, value in sent.headers.items() if name not in TRANSPORT_HEADERS
    } == CONTRACT["expectedForwarded"]["headers"]
    assert json.loads(sent.body) == body


def test_the_key_goes_to_anthropic_alone() -> None:
    assert anthropic_api.ORIGIN == "https://api.anthropic.com"


def test_refuses_a_body_that_was_not_json(anthropic: FakeAnthropic) -> None:
    response = forward_to_anthropic(CONTRACT["apiKey"], CONTRACT["request"]["headers"], None)

    assert response.status == 400
    assert anthropic.requests == []


def test_refuses_a_request_that_names_no_api_version(anthropic: FakeAnthropic) -> None:
    headers = {
        name: value
        for name, value in CONTRACT["request"]["headers"].items()
        if name != "anthropic-version"
    }

    response = forward_to_anthropic(CONTRACT["apiKey"], headers, CONTRACT["request"]["body"])

    assert response.status == 400
    assert anthropic.requests == []


def test_our_own_errors_have_the_type_the_page_looks_for() -> None:
    client = (REPO_ROOT / "packages/claude/src/client.ts").read_text(encoding="utf-8")
    match = re.search(r"PASS_THROUGH_ERROR_TYPE = '(\w+)'", client)
    assert match is not None

    response = forward_to_anthropic(None, {}, None)
    assert isinstance(response.body, dict)
    assert response.body["error"]["type"] == match[1]
