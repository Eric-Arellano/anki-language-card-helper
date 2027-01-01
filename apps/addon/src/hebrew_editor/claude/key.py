"""The learner's Claude key, kept in a file that only the learner's own account may read. The page
can save, check or remove a key, but no answer to the page holds one. Removing the add-on leaves the
file behind.

*Rejected: the add-on's config, because Anki's Config dialog shows it in plain text to anyone at the
screen.*
*Rejected: the macOS Keychain, because any process of the same user can read an item written through
`security` anyway, and it is one more per-platform path.*
*Rejected: an Anki window that takes the key, so the page never sees one, because only a malicious
npm package in a release could take a key as it is pasted. The page may load nothing from another
site, so the package would have to send the key out in a link that the learner sees open. It could
spend the learner's credit without the key anyway.*
"""

import logging
import re
from http import HTTPStatus
from pathlib import Path
from typing import Literal, TypedDict

from ..api_response import AppBug
from ..replace_file import replace_file
from .anthropic_api import AnthropicUnreachable, ask_anthropic

logger = logging.getLogger(__name__)

KEY_FILENAME = "claude-key"
# What an HTTP header may hold. Python refuses to send anything else, with an error that quotes it.
SENDABLE = re.compile(r"[!-~]+")
# Someone is watching, and Anthropic lists models in a second or so.
CHECK_TIMEOUT_SECONDS = 15

# "unclear" is an answer that says nothing of the key, such as Anthropic being overloaded.
type KeyCheckFailure = Literal["refused", "unreachable", "unclear"]
type KeyCheck = Literal["accepted"] | KeyCheckFailure


class KeySaved(TypedDict):
    kind: Literal["saved"]
    replacedAnother: bool


class KeyNotSaved(TypedDict):
    """Any key saved before stays."""

    kind: Literal["notAKey"] | KeyCheckFailure


class ClaudeAccess(TypedDict):
    """What of `ClaudeAccess` in `packages/claude/src/client.ts` the key alone settles."""

    kind: Literal["ready", "noKey"]


def parse_key(text: str) -> str | None:
    """The key in `text`, or `None` if no key could look like that."""
    key = text.strip()
    return key if SENDABLE.fullmatch(key) else None


def read_key(private_folder: Path) -> str | None:
    try:
        return parse_key((private_folder / KEY_FILENAME).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    # The learner can then paste the key again, rather than the card helper never opening.
    except (OSError, ValueError):
        logger.exception("Failed to read the Claude key")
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


def save_key(private_folder: Path, key: str) -> None:
    """Save `key` in place of the last one."""
    replace_file(private_folder / KEY_FILENAME, key)


def check_then_save_key(private_folder: Path, request: object) -> KeySaved | KeyNotSaved:
    """Save the key that the learner pasted once Anthropic accepts it."""
    match request:
        case {"key": str(pasted), **rest} if not rest:
            pass
        case _:
            raise AppBug(HTTPStatus.BAD_REQUEST, "The body must be { key }")
    key = parse_key(pasted)
    if key is None:
        return {"kind": "notAKey"}
    check = check_key(key)
    if check != "accepted":
        return {"kind": check}
    replaced_another = read_key(private_folder) not in (None, key)
    save_key(private_folder, key)
    return {"kind": "saved", "replacedAnother": replaced_another}


def check_saved_key(private_folder: Path) -> KeyCheck | None:
    """`None` without a key."""
    key = read_key(private_folder)
    return None if key is None else check_key(key)


def remove_key(private_folder: Path) -> None:
    (private_folder / KEY_FILENAME).unlink(missing_ok=True)


def claude_access(private_folder: Path) -> ClaudeAccess:
    return {"kind": "noKey" if read_key(private_folder) is None else "ready"}
