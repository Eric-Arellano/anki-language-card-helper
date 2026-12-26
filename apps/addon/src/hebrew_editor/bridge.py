"""The page's requests as they arrive over Anki's bridge, which `apps/editor/src/lib/api/bridge.ts`
sends, and the answers it waits for."""

import base64
import json
import logging
from collections.abc import Callable
from concurrent.futures import Future

from anki.collection import Collection, OpChanges

from . import api
from .api_response import ApiResponse, answer_or_refusal, unexpected_failure

logger = logging.getLogger(__name__)

# Runs the first on another thread, then calls the second on this one.
type RunInBackground = Callable[
    [Callable[[], ApiResponse], Callable[[Future[ApiResponse]], None]], None
]


def answer_message(
    collection: Collection,
    files: api.AddonFiles,
    message: str,
    *,
    run_in_background: RunInBackground,
    run_script: Callable[[str], None],
    on_change: Callable[[OpChanges], None],
) -> None:
    """Answer `message`, the JSON of a request and its id, by having the page run a script. That
    happens before this returns, unless the answer runs in the background. `on_change` hears what
    the request changed in the collection, if anything."""
    try:
        fields = json.loads(message)
        request_id = fields["id"]
        request = api.ApiRequest(
            method=fields["method"],
            path_and_query=fields["path"],
            headers=fields["headers"],
            body=fields["body"].encode(),
        )
    # Without an id, no request is waiting for an answer.
    except Exception:
        logger.exception("Failed to read the page's message")
        return

    def reply(answer: Callable[[], ApiResponse]) -> None:
        # The page would wait for good if this raised.
        try:
            response = answer_or_refusal(answer)
            if response.changes is not None:
                on_change(response.changes)
            script = _reply_script(request_id, response)
        except Exception as error:
            logger.exception("Failed to answer the page")
            script = _reply_script(request_id, unexpected_failure(error))
        run_script(script)

    match api.route(files, request):
        case api.OnMainThread(answer_from):
            reply(lambda: answer_from(collection))
        case api.InBackground(answer):
            run_in_background(answer, lambda done: reply(done.result))


def _reply_script(request_id: str, response: ApiResponse) -> str:
    if isinstance(response.body, bytes):
        payload = {"base64": base64.b64encode(response.body).decode("ascii")}
    else:
        payload = {"body": response.body}
    reply = {"status": response.status, "headers": dict(response.headers), **payload}
    return f"receiveAnkiReply({json.dumps(request_id)}, {json.dumps(reply)})"
