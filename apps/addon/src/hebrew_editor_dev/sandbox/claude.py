import json
from dataclasses import dataclass
from http import HTTPStatus

from hebrew_editor_dev.paths import CLAUDE_FIXTURES


@dataclass(frozen=True)
class ClaudeReply:
    """A reply the Anthropic API gave, replayed as it came: a message, or an error body."""

    status: HTTPStatus
    body: bytes


def read_reply(entry: object) -> ClaudeReply:
    """A scenario's `{"status": 200, "reply": "<fixture>.json"}`, with the fixture read."""
    if not isinstance(entry, dict) or entry.keys() != {"status", "reply"}:
        raise ValueError(f'a Claude reply is {{"status": ..., "reply": ...}}, not {entry!r}')
    status, reply = entry["status"], entry["reply"]
    if not isinstance(status, int) or not isinstance(reply, str):
        raise ValueError(f"a Claude reply's status is a number and its reply a name, not {entry!r}")
    return ClaudeReply(HTTPStatus(status), (CLAUDE_FIXTURES / reply).read_bytes())


# A made-up reply would show a state Claude never reaches, so an empty queue is an error, worded to
# show up in the editor, which prints a 400's message.
NOTHING_QUEUED = ClaudeReply(
    HTTPStatus.BAD_REQUEST,
    json.dumps(
        {
            "type": "error",
            "error": {
                "type": "invalid_request_error",
                "message": "The sandbox has no Claude reply left to replay. Reset it to a scenario "
                "whose claude lists one.",
            },
        }
    ).encode(),
)
