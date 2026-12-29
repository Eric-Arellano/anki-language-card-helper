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

    # Kept, because `answer_or_error` encodes the body before whoever sends it does.
    @cached_property
    def content(self) -> bytes:
        """The body as it is sent."""
        return self.body if isinstance(self.body, bytes) else json.dumps(self.body).encode()


class LearnerFacingError(Exception):
    """The request failed for a reason the learner can act on. The page shows them `message`."""

    def __init__(self, status: HTTPStatus, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


class AppBug(Exception):
    """The request failed for a reason no learner can act on, such as a request the page should
    never have sent. The page says what to try, and offers `details` to copy into a report."""

    def __init__(self, status: HTTPStatus, details: str) -> None:
        super().__init__(details)
        self.status = status
        self.details = details


def answer_or_error(answer: Callable[[], object]) -> ApiResponse:
    """The response that `answer` gives, or the one that tells the page why it failed.

    `answer` may return just the value for the page, which goes as OK, or an `ApiResponse` when the
    response needs headers, a change to the collection or another status. It raises
    `LearnerFacingError` or `AppBug` to refuse the request. An error of any other kind is a bug too.
    """
    try:
        answered = answer()
        response = (
            answered if isinstance(answered, ApiResponse) else ApiResponse(HTTPStatus.OK, answered)
        )
        # Encoded here, so a body that JSON can't hold is a failure the page hears of.
        _ = response.content
        return response
    except LearnerFacingError as error:
        return ApiResponse(error.status, {"message": error.message})
    except AppBug as bug:
        return ApiResponse(bug.status, {"details": bug.details})
    # The page would wait for good if this raised.
    except Exception as error:
        logger.exception("Failed to answer the page")
        # Not the error's own text, which could hold a path in the learner's home folder or their
        # Claude key, and the learner sends these details to someone else.
        details = f"{type(error).__name__} at {_where_raised(error)}"
        return ApiResponse(HTTPStatus.INTERNAL_SERVER_ERROR, {"details": details})


def _where_raised(error: Exception) -> str:
    """Each file and line the error passed through, without the folders."""
    return ", ".join(
        f"{Path(frame.filename).name}:{frame.lineno}"
        for frame in traceback.extract_tb(error.__traceback__)
    )
