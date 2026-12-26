import json
import logging
import traceback
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from functools import cached_property
from http import HTTPStatus
from pathlib import Path

from anki.collection import OpChanges

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ApiResponse:
    status: int
    # Sent as JSON, unless it is `bytes`, which go as they are.
    body: object
    headers: Mapping[str, str] = field(default_factory=dict)
    # What the request changed in the collection, which Anki's own windows must hear of.
    changes: OpChanges | None = None

    # Kept, because `answer_or_refusal` encodes the body before whoever sends it does.
    @cached_property
    def content(self) -> bytes:
        """The body as it is sent."""
        return self.body if isinstance(self.body, bytes) else json.dumps(self.body).encode()


class ApiError(Exception):
    """The request is refused, with a message the page shows, for the learner to act on."""

    def __init__(self, status: HTTPStatus, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


class AppBug(Exception):
    """The request is refused for a reason no learner can act on, such as one the page should never
    have sent. The page says the app has a bug, and offers `details` to copy."""

    def __init__(self, status: HTTPStatus, details: str) -> None:
        super().__init__(details)
        self.status = status
        self.details = details


def answer_or_refusal(answer: Callable[[], ApiResponse]) -> ApiResponse:
    """What `answer` returns, or the response that tells the page why it refused or that it
    failed."""
    try:
        response = answer()
        # Encoded here, so a body that JSON can't hold is a failure the page hears of.
        _ = response.content
        return response
    except ApiError as error:
        return ApiResponse(error.status, {"message": error.message})
    except AppBug as bug:
        return ApiResponse(bug.status, {"details": bug.details})
    # The page would wait for good if this raised.
    except Exception as error:
        logger.exception("Failed to answer the page")
        return unexpected_failure(error)


def unexpected_failure(error: Exception) -> ApiResponse:
    """The response to a request whose answer raised what nothing expected."""
    # Not the error's own text, which could hold a path in the learner's home folder or their Claude
    # key, and the learner sends these details to someone else.
    raised_through = ", ".join(
        f"{Path(frame.filename).name}:{frame.lineno}"
        for frame in traceback.extract_tb(error.__traceback__)
    )
    return ApiResponse(
        HTTPStatus.INTERNAL_SERVER_ERROR,
        {"details": f"{type(error).__name__} at {raised_through}"},
    )
