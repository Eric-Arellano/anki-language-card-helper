"""Drives the editor's window in a running Anki, for the tests in `tests/gui/`.

`aqt` is imported inside each function, because the tests' fixture sets what Qt reads as it loads.
"""

import base64
import json
import re
import sys
import threading
import time
from collections.abc import Callable
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor.addon_files import private_folder_in
from hebrew_editor_dev.dev_anki.data_folder import ADDON_FOLDER

TIMEOUT_SECONDS = 30
# Where the word is typed.
FIRST_FIELD = "document.querySelector('input')"

# The `hold_back` fixture. Takes one of the add-on's modules, the name of a function in it that runs
# in the background, and what that function should answer. The answer comes once the test calls what
# this returns.
type HoldBack = Callable[[str, str, object], Callable[[], None]]


def private_folder(aqt: ModuleType) -> Path:
    return private_folder_in(Path(aqt.mw.pm.base))


def installed(module: str) -> Any:
    """A module of the add-on as Anki loaded it, which isn't the one a test could import."""
    return sys.modules[f"{ADDON_FOLDER}.{module}"]


def choose_from_tools_menu(aqt: ModuleType, label: str) -> None:
    [action] = [action for action in aqt.mw.form.menuTools.actions() if action.text() == label]
    action.trigger()


def open_from_tools_menu(aqt: ModuleType) -> Any:
    choose_from_tools_menu(aqt, installed("gui.window").TITLE)
    return editor_window(aqt)


def editor_window(aqt: ModuleType) -> Any:
    """The editor's window, open or hidden, or None when there is none."""
    return aqt.dialogs.getInstance(installed("gui.window").WINDOW_KEY)


def click_top_bar_link(aqt: ModuleType) -> None:
    title = installed("gui.window").TITLE
    link = f"document.querySelector('.toolbar [aria-label=\"{title}\"]')"
    toolbar = aqt.mw.toolbar.web
    wait_until(lambda: evaluate_in(toolbar, f"{link} !== null"))
    evaluate_in(toolbar, f"{link}.click(); 0")


def wait_until(is_done: Callable[[], object]) -> None:
    from PyQt6.QtTest import QTest

    deadline = time.monotonic() + TIMEOUT_SECONDS
    while not is_done():
        assert time.monotonic() < deadline, f"nothing after {TIMEOUT_SECONDS} seconds"
        # Unlike `processEvents`, this also destroys what Anki has passed to `deleteLater`.
        # PyQt's types miss that it is static.
        QTest.qWait(10)  # ty: ignore[missing-argument, invalid-argument-type]


def has_rendered(window: Any) -> bool:
    # The page renders only once it has asked the collection for a word in progress.
    return evaluate(window, f"{FIRST_FIELD} !== null")


def evaluate(window: Any, script: str) -> Any:
    return evaluate_in(window.web, script)


def evaluate_in(webview: Any, script: str) -> Any:
    results: list[object] = []
    webview.page().runJavaScript(script, results.append)
    wait_until(lambda: results)
    return results[0]


def bridge_message(request_id: str, method: str, path: str, body: str = "") -> str:
    return json.dumps(
        {"id": request_id, "method": method, "path": path, "headers": {}, "body": body}
    )


def ask_over_the_bridge(window: Any, path: str) -> Any:
    """The add-on's answer to a GET. For a path that needs the collection, it comes after every
    message the page sent before it."""
    request = json.dumps(bridge_message("test", "GET", path))
    evaluate(
        window,
        f"""
        window.reply = undefined;
        window.receiveForPage ??= receiveAnkiReply;
        receiveAnkiReply = (id, reply) =>
          id === 'test' ? (window.reply = reply) : receiveForPage(id, reply);
        pycmd({request});
        0
        """,
    )
    wait_until(lambda: evaluate(window, "window.reply !== undefined"))
    return evaluate(window, "window.reply")


def record_replies(window: Any) -> Callable[[], list[str]]:
    """Have the page note each reply from here on. What this returns gives the ids of those replies,
    in order."""
    evaluate(
        window,
        """
        window.repliedTo = [];
        window.receiveUnrecorded = receiveAnkiReply;
        receiveAnkiReply = (id, reply) => {
          repliedTo.push(id);
          receiveUnrecorded(id, reply);
        };
        0
        """,
    )
    return lambda: evaluate(window, "repliedTo")


def says(window: Any, text: str) -> bool:
    return evaluate(window, f"document.body.innerText.includes({json.dumps(text)})")


def type_word(window: Any, word: str) -> None:
    evaluate(
        window,
        f"""
        {FIRST_FIELD}.focus();
        document.execCommand('insertText', false, {json.dumps(word)});
        """,
    )


def typed_word(window: Any) -> str:
    return evaluate(window, f"{FIRST_FIELD}.value")


def type_into(window: Any, label: str, text: str) -> None:
    evaluate(
        window,
        f"""
        [...document.querySelectorAll('input')]
          .find((each) => [each.ariaLabel, each.labels[0]?.innerText]
            .some((name) => name?.startsWith({json.dumps(label)})))
          .focus();
        document.execCommand('selectAll');
        document.execCommand('insertText', false, {json.dumps(text)});
        """,
    )


def click(window: Any, name: str) -> None:
    """Click the button or choice of this name, once it can be clicked."""
    wait_until(
        lambda: evaluate(
            window,
            f"""
            (() => {{
              const named = [...document.querySelectorAll('button, label')].find((each) => {{
                const name = each.cloneNode(true);
                // The shortcut a button shows isn't part of its name.
                name.querySelectorAll('[aria-hidden]').forEach((hidden) => hidden.remove());
                return name.textContent.trim() === {json.dumps(name)};
              }});
              if (named === undefined || named.disabled) return false;
              named.click();
              return true;
            }})()
            """,
        )
    )


def drop(window: Any, file: Path) -> None:
    from aqt.qt import (
        QApplication,
        QDragEnterEvent,
        QDragMoveEvent,
        QDropEvent,
        QMimeData,
        QPoint,
        QPointF,
        Qt,
        QUrl,
    )

    files = QMimeData()
    files.setUrls([QUrl.fromLocalFile(str(file))])
    at = QPoint(200, 200)
    how = (Qt.DropAction.CopyAction, files, Qt.MouseButton.LeftButton)
    no_keys = Qt.KeyboardModifier.NoModifier

    evaluate(window, "addEventListener('dragover', () => (window.draggedOver = true)); 0")
    QApplication.sendEvent(window.web, QDragEnterEvent(at, *how, no_keys))
    QApplication.sendEvent(window.web, QDragMoveEvent(at, *how, no_keys))
    # Chromium drops only once the page has said it takes the drag.
    wait_until(lambda: evaluate(window, "window.draggedOver === true"))
    QApplication.sendEvent(window.web, QDropEvent(QPointF(at), *how, no_keys))


def record_scripts(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Every script the page is sent from here on, with any bytes in it as text."""
    web_view = installed("gui.window").EditorWebView
    run_script = web_view._run_script
    scripts: list[str] = []

    def record_and_run(web: Any, script: str) -> None:
        encoded = re.search(r'"base64": "([^"]*)"', script)
        scripts.append(script)
        if encoded is not None:
            scripts.append(base64.b64decode(encoded[1]).decode("utf-8", "replace"))
        run_script(web, script)

    monkeypatch.setattr(web_view, "_run_script", record_and_run)
    return scripts


def kept_draft(aqt: ModuleType) -> str:
    file = private_folder(aqt) / "drafts" / f"{aqt.mw.pm.name}.json"
    return file.read_text(encoding="utf-8") if file.exists() else ""


def background_threads() -> list[threading.Thread]:
    name = installed("gui.background").THREAD_NAME
    return [thread for thread in threading.enumerate() if thread.name == name]


def run_what_threads_left_for_the_main_one(aqt: ModuleType) -> None:
    wait_until(lambda: background_threads() == [])
    # Anki calls back in the order it was asked to.
    called_back: list[object] = []
    aqt.mw.taskman.run_on_main(lambda: called_back.append(None))
    wait_until(lambda: called_back)
