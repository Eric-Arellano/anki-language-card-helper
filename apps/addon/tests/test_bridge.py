import base64
import json
import re
from collections.abc import Callable
from concurrent.futures import Future
from pathlib import Path
from urllib.parse import quote

import pytest
from anki.collection import Collection, OpChanges

from hebrew_editor import bridge
from hebrew_editor.addon_files import AddonFiles
from hebrew_editor.api_response import ApiResponse


class Page:
    """The page's end of the bridge, and what it and Anki hear. A background task waits in
    `waiting` until the test runs it."""

    def __init__(self, collection: Collection, folder: Path) -> None:
        self.collection = collection
        self.files = AddonFiles.in_folder(
            folder, private_folder=folder / "private", downloads=folder
        )
        self.replies: dict[str, dict] = {}
        self.changes: list[OpChanges] = []
        self.waiting: list[Callable[[], None]] = []

    def send(self, message: str) -> None:
        bridge.answer_message(
            self.collection,
            self.files,
            message,
            run_in_background=self._run_in_background,
            run_script=self._run_script,
            on_change=self.hear_change,
        )

    def hear_change(self, changes: OpChanges) -> None:
        self.changes.append(changes)

    def ask(self, method: str, path: str, body: str = "") -> None:
        """Send a request whose id is its path."""
        self.send(
            json.dumps({"id": path, "method": method, "path": path, "headers": {}, "body": body})
        )

    def _run_in_background(
        self,
        task: Callable[[], ApiResponse],
        on_done: Callable[[Future[ApiResponse]], None],
    ) -> None:
        def run() -> None:
            future: Future[ApiResponse] = Future()
            try:
                future.set_result(task())
            except Exception as error:
                future.set_exception(error)
            on_done(future)

        self.waiting.append(run)

    def _run_script(self, script: str) -> None:
        call = re.fullmatch(r"receiveAnkiReply\((.*)\)", script)
        assert call is not None
        request_id, reply = json.loads(f"[{call[1]}]")
        self.replies[request_id] = reply


@pytest.fixture
def page(collection: Collection, tmp_path: Path) -> Page:
    return Page(collection, tmp_path)


def test_answer_message_answers_a_read_with_its_hebrew_intact(page: Page) -> None:
    body = json.dumps({"action": "findNotes", "params": {"query": "Word:כלב"}}, ensure_ascii=False)
    page.ask("POST", "/api/anki/read", body)

    found = list(page.collection.find_notes("Word:כלב"))
    assert len(found) == 1
    assert page.replies == {
        "/api/anki/read": {
            "status": 200,
            "headers": {},
            "body": {"result": found, "error": None},
        }
    }
    assert page.changes == []


def test_answer_message_answers_with_why_a_read_is_refused(page: Page) -> None:
    page.ask("POST", "/api/anki/read", '{"action": "deleteNotes"}')

    assert page.replies["/api/anki/read"] == {
        "status": 403,
        "headers": {},
        "body": {"details": "deleteNotes is not a read this app may ask Anki for"},
    }


def test_answer_message_tells_what_adding_a_note_changed(page: Page) -> None:
    page.ask(
        "POST",
        "/api/anki/notes",
        json.dumps(
            {
                "fields": {"Word": "דג"},
                "allowDuplicate": False,
                "cardTypesToSuspend": [],
                "otherNotes": [],
            }
        ),
    )

    assert page.replies["/api/anki/notes"]["status"] == 200
    [changes] = page.changes
    assert changes.note


def test_a_failure_to_tell_anki_leaves_the_page_its_answer(
    page: Page, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(_changes: OpChanges) -> None:
        raise RuntimeError("another add-on failed")

    monkeypatch.setattr(page, "hear_change", fail)

    with pytest.raises(RuntimeError, match="another add-on failed"):
        page.ask(
            "POST",
            "/api/anki/notes",
            json.dumps(
                {
                    "fields": {"Word": "דג"},
                    "allowDuplicate": False,
                    "cardTypesToSuspend": [],
                    "otherNotes": [],
                }
            ),
        )

    assert page.replies["/api/anki/notes"]["status"] == 200


def test_answer_message_looks_a_word_up_in_the_background(page: Page) -> None:
    page.ask("POST", "/api/dictionary/entries", '{"lookupKeys": []}')
    page.ask("GET", "/api/claude/access")
    assert list(page.replies) == ["/api/claude/access"]

    [run] = page.waiting
    run()
    # The page has no index here.
    assert page.replies["/api/dictionary/entries"]["status"] == 503


def test_answer_message_answers_500_when_a_background_task_fails(page: Page) -> None:
    page.files.dictionary_index.write_text("not an index", encoding="utf-8")

    page.ask("POST", "/api/dictionary/entries", '{"lookupKeys": []}')
    [run] = page.waiting
    run()

    reply = page.replies["/api/dictionary/entries"]
    assert reply["status"] == 500
    details = reply["body"]["details"]
    assert re.fullmatch(r"DatabaseError at .*\bdictionary\.py:\d+", details)
    # The learner sends these on, so they hold no path of theirs.
    assert "/" not in details


def test_answer_message_answers_500_when_json_cannot_hold_the_answer(
    page: Page, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("hebrew_editor.dictionary.query_entries", lambda *_: {"rows": [b"\xff"]})

    page.ask("POST", "/api/dictionary/entries", '{"lookupKeys": []}')
    [run] = page.waiting
    run()

    assert page.replies["/api/dictionary/entries"]["status"] == 500


def test_answer_message_sends_a_files_bytes_as_base64(page: Page) -> None:
    (page.files.downloads / "pronunciation_he_דג (1).mp3").write_bytes(b"\xff\xfb")
    path = f"/api/forvo/downloads/file?filename={quote('pronunciation_he_דג (1).mp3')}"

    page.ask("GET", path)
    [run] = page.waiting
    run()

    assert page.replies[path] == {
        "status": 200,
        "headers": {"content-type": "audio/mpeg"},
        "base64": base64.b64encode(b"\xff\xfb").decode(),
    }


@pytest.mark.parametrize(
    "message",
    ["domDone", "{}", '{"id": "a", "method": "GET", "path": "/", "headers": {}, "body": 1}'],
)
def test_answer_message_ignores_what_it_cannot_read(page: Page, message: str) -> None:
    page.send(message)

    assert page.replies == {}
