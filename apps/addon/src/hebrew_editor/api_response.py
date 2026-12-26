import traceback
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from http import HTTPStatus
from pathlib import Path

from anki.collection import OpChanges


@dataclass(frozen=True)
class ApiResponse:
    status: int
    # Sent as JSON, unless it is `bytes`, which go as they are.
    body: object
    headers: Mapping[str, str] = field(default_factory=dict)
    # What the request changed in the collection, which Anki's own windows must hear of.
    changes: OpChanges | None = None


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
    """What `answer` returns, or the response that tells the page why it refused."""
    try:
        return answer()
    except ApiError as error:
        return ApiResponse(error.status, {"message": error.message})
    except AppBug as bug:
        return ApiResponse(bug.status, {"details": bug.details})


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
