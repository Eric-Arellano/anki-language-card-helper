import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from http import HTTPStatus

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


class ApiError(Exception):
    """The request is refused, with a message the page shows. `details` is for whoever set up the
    app, when only they can fix what the message says."""

    def __init__(self, status: HTTPStatus, message: str, details: str | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.details = details


def answer_or_refusal(answer: Callable[[], ApiResponse]) -> ApiResponse:
    """What `answer` returns, or the response that tells the page why it refused or that it
    failed."""
    try:
        return answer()
    except ApiError as error:
        details = {} if error.details is None else {"details": error.details}
        return ApiResponse(error.status, {"message": error.message, **details})
    # The page would wait for good if this raised.
    except Exception:
        logger.exception("Failed to answer the page")
        return ApiResponse(HTTPStatus.INTERNAL_SERVER_ERROR, {"message": "Internal Error"})
