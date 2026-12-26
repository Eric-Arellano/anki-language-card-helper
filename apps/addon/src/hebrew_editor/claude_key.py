"""The learner's Claude key, kept in a file of `user_files/`, which the add-on's updates leave
alone. Only the learner's own account may read the file. On Windows, their user folder is what sees
to that. The key never goes to the page.

*Rejected: the add-on's config, because Anki's Config dialog shows it in plain text to anyone at the
screen.*
*Rejected: the macOS Keychain, because any process of the same user can read an item written through
`security` anyway, and it is one more per-platform path.*
"""

import os
import re
import tempfile
from http import HTTPStatus
from pathlib import Path
from typing import Literal, TypedDict

from .anthropic_api import AnthropicUnreachable, ask_anthropic

KEY_FILENAME = "claude-key"
# What an HTTP header may hold. Python refuses to send anything else, with an error that quotes it.
SENDABLE = re.compile(r"[!-~]+")
# Someone is watching the dialog, and Anthropic lists models in a second or so.
CHECK_TIMEOUT_SECONDS = 15

# "unclear" is an answer that says nothing of the key, such as Anthropic being overloaded.
type KeyCheckFailure = Literal["refused", "unreachable", "unclear"]
type KeyCheck = Literal["accepted"] | KeyCheckFailure


class ClaudeAccess(TypedDict):
    """What of `ClaudeAccess` in `packages/claude/src/client.ts` the key alone settles."""

    kind: Literal["ready", "noKey"]


def parse_key(text: str) -> str | None:
    """The key in `text`, or `None` if no key could look like that."""
    key = text.strip()
    return key if SENDABLE.fullmatch(key) else None


def read_key(user_files: Path) -> str | None:
    try:
        return parse_key((user_files / KEY_FILENAME).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None


def check_key(key: str) -> KeyCheck:
    """Whether Anthropic takes `key`, asked by listing the models, which costs nothing."""
    try:
        reply = ask_anthropic(
            "/v1/models?limit=1",
            key=key,
            headers={"anthropic-version": "2026-10-21"},
            timeout_seconds=CHECK_TIMEOUT_SECONDS,
        )
    except AnthropicUnreachable:
        return "unreachable"
    match reply.status:
        case HTTPStatus.OK:
            return "accepted"
        case HTTPStatus.UNAUTHORIZED:
            return "refused"
    return "unclear"


def save_key(user_files: Path, key: str) -> None:
    """Save `key` in place of the last one."""
    user_files.mkdir(parents=True, exist_ok=True)
    # Made readable by this account alone, then swapped in, so the key is never in a file others may
    # read, nor half in one.
    descriptor, partial = tempfile.mkstemp(dir=user_files, prefix=KEY_FILENAME)
    with os.fdopen(descriptor, "w", encoding="utf-8") as file:
        file.write(key)
    Path(partial).replace(user_files / KEY_FILENAME)


def remove_key(user_files: Path) -> None:
    (user_files / KEY_FILENAME).unlink(missing_ok=True)


def claude_access(user_files: Path) -> ClaudeAccess:
    return {"kind": "noKey" if read_key(user_files) is None else "ready"}
