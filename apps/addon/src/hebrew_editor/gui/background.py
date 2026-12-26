"""Work that would freeze Anki on its main thread, such as asking Claude."""

import threading
from collections.abc import Callable
from concurrent.futures import Future

import aqt

THREAD_NAME = "hebrew-card-helper"


def run_in_background[Answer](
    task: Callable[[], Answer], on_done: Callable[[Future[Answer]], None]
) -> None:
    """Run `task` on a thread of its own, then `on_done` on the main one."""

    def run() -> None:
        future: Future[Answer] = Future()
        try:
            future.set_result(task())
        except Exception as error:
            future.set_exception(error)
        aqt.mw.taskman.run_on_main(lambda: on_done(future))

    # Not one of Anki's own background threads, which Python waits for as it exits. Claude can take
    # minutes to answer, and Anki would hang on quitting until then.
    threading.Thread(target=run, name=THREAD_NAME, daemon=True).start()
