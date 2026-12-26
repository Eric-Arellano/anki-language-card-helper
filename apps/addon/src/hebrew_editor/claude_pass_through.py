"""Forwards the page's requests to Anthropic with the key added, so the key never reaches the page.
The rules here bound what the page, or a bug in it, can send and spend: only the request this app
makes. They are `tests/contract/claude-pass-through.json`, whose request `ask.test.ts` in the editor
holds the page to.

It logs nothing, since a request holds a learner's words. Once the page has given up on an answer,
Claude still finishes it.
"""

from collections.abc import Mapping
from http import HTTPStatus

from .anthropic_api import AnthropicUnreachable, ask_anthropic
from .api_response import ApiResponse

# As long as the SDK in the page waits.
TIMEOUT_SECONDS = 600
BETAS = "server-side-fallback-2026-07-01"
MAX_TOKENS = 16000
# The SDK in the page reads the last three to decide whether and when to try again.
RESPONSE_HEADERS_FOR_PAGE = [
    "content-type",
    "request-id",
    "x-should-retry",
    "retry-after",
    "retry-after-ms",
]


def forward_to_anthropic(key: str | None, headers: Mapping[str, str], body: object) -> ApiResponse:
    """Anthropic's answer, or our own refusal in the shape of Anthropic's errors."""
    if key is None:
        return _refusal(
            HTTPStatus.BAD_REQUEST,
            "Claude has no key. Choose “Set up Claude for Hebrew card helper” in Anki's Tools "
            "menu.",
        )
    api_version = headers.get("anthropic-version")
    if (
        api_version is None
        or headers.get("anthropic-beta") != BETAS
        or not _is_the_apps_request(body)
    ):
        return _refusal(
            HTTPStatus.BAD_REQUEST,
            "The page sent Claude a request the add-on doesn't allow.",
            error_type="pass_through_bug",
        )
    try:
        reply = ask_anthropic(
            "/v1/messages",
            key=key,
            headers={
                "content-type": "application/json",
                "anthropic-version": api_version,
                "anthropic-beta": BETAS,
            },
            body=body,
            timeout_seconds=TIMEOUT_SECONDS,
        )
    except AnthropicUnreachable:
        return _refusal(
            HTTPStatus.BAD_GATEWAY,
            "The card helper can't reach Claude. Make sure you're online, then try again.",
        )
    return ApiResponse(
        reply.status,
        reply.content,
        headers={
            name: reply.headers[name] for name in RESPONSE_HEADERS_FOR_PAGE if name in reply.headers
        },
    )


def _is_the_apps_request(body: object) -> bool:
    """Whether `body` asks for what `REQUEST_SETTINGS` in `apps/editor/src/lib/ai/settings.ts` does,
    and nothing more. Much of what else the API takes costs more: a web search tool, a dearer
    fallback model, a higher effort, an image."""
    match body:
        case {
            "model": "claude-opus-5-5",
            "max_tokens": int(max_tokens),
            "fallbacks": "default",
            "output_config": {
                "effort": "medium",
                "format": {"type": "json_schema", "schema": dict(), **more_format},
                **more_config,
            },
            "system": str(),
            "messages": [{"role": "user", "content": str(), **more_message}],
            **more,
        }:
            has_more = more or more_config or more_format or more_message
            return not has_more and 0 < max_tokens <= MAX_TOKENS
    return False


# The default type is `PASS_THROUGH_ERROR_TYPE` in `packages/claude/src/client.ts`. The page shows
# that type's message, and treats any other type as the app's bug.
def _refusal(
    status: HTTPStatus, message: str, *, error_type: str = "pass_through_error"
) -> ApiResponse:
    error = {"type": error_type, "message": message}
    return ApiResponse(status, {"type": "error", "error": error})
