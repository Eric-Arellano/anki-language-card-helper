"""Requests to Anthropic, the one host the add-on reaches. Each carries the learner's key, so
nothing here logs, and no error says what was sent.
"""

import json
from collections.abc import Mapping
from dataclasses import dataclass
from email.message import Message
from http.client import HTTPException, HTTPMessage
from typing import IO
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

# The sandbox replaces this with its own server, which replays recorded replies. Nothing a learner
# runs or sets can.
ORIGIN: str = "https://api.anthropic.com"


@dataclass(frozen=True)
class AnthropicReply:
    # Not an `HTTPStatus`, which lacks Anthropic's 529 for "overloaded".
    status: int
    # Finds a header by its name in any case.
    headers: Message
    content: bytes


class AnthropicUnreachable(Exception):
    """No answer came, whether the learner is offline or Anthropic took too long."""


class _RefuseRedirects(HTTPRedirectHandler):
    # A redirect followed would take the key along. The page or the dialog gets the redirect itself.
    def redirect_request(
        self,
        req: Request,
        fp: IO[bytes],
        code: int,
        msg: str,
        headers: HTTPMessage,
        newurl: str,
    ) -> None:
        return None


def ask_anthropic(
    path: str,
    *,
    key: str,
    headers: Mapping[str, str],
    body: object = None,
    timeout_seconds: float,
) -> AnthropicReply:
    """What Anthropic answers, a refusal included. A `body` is posted, and without one this is a
    GET."""
    request = Request(
        ORIGIN + path,
        data=None if body is None else json.dumps(body).encode(),
        # Some firewalls turn away the name Python gives itself.
        headers={**headers, "x-api-key": key, "user-agent": "Anki add-on"},
    )
    # Anki has Python trust the certificates the computer does, such as a school's or an office's.
    opener = build_opener(_RefuseRedirects)
    try:
        try:
            response = opener.open(request, timeout=timeout_seconds)
        # Python raises any answer but a success, and what it raises is the answer.
        except HTTPError as error:
            response = error
        with response:
            return AnthropicReply(response.code, response.headers, response.read())
    except (OSError, HTTPException):
        raise AnthropicUnreachable from None
