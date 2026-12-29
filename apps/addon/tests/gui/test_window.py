import json
import os
import signal
import sys
from collections.abc import Callable, Iterator
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor_dev.dev_anki.data_folder import ADDON_FOLDER
from hebrew_editor_dev.dev_anki.dev_server import dev_server, load_editor_from
from hebrew_editor_dev.testing.editor_window import (
    HoldBack,
    ask_over_the_bridge,
    background_threads,
    bridge_message,
    click_top_bar_link,
    editor_window,
    evaluate,
    has_rendered,
    installed,
    kept_draft,
    open_from_tools_menu,
    record_replies,
    run_what_threads_left_for_the_main_one,
    type_word,
    typed_word,
    wait_until,
)

ADD_DAG = bridge_message(
    "add",
    "POST",
    "/api/anki/notes",
    json.dumps({"fields": {"Word": "דג"}, "allowDuplicate": False, "cardTypesToSuspend": []}),
)


@pytest.fixture
def quick_retry(aqt: ModuleType, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(installed("gui.window"), "BUSY_RETRY_MS", 10)


@pytest.fixture
def busy_anki(aqt: ModuleType, window: Any, quick_retry: None) -> Iterator[Callable[[], None]]:
    """Makes Anki busy, as a sync does. The test calls this to end it."""
    # Any request the page still has to make would mix with the test's own.
    ask_over_the_bridge(window, "/api/draft")
    aqt.mw.progress.start()
    yield aqt.mw.progress.finish
    # For a test that failed first. Anki ignores it otherwise.
    aqt.mw.progress.clear()


def wait_past_a_retry() -> None:
    from PyQt6.QtTest import QTest

    # PyQt's types miss that it is static.
    QTest.qWait(2 * installed("gui.window").BUSY_RETRY_MS)  # ty: ignore[missing-argument]


def crash_page(window: Any) -> None:
    os.kill(window.web.page().renderProcessPid(), signal.SIGTERM)


def open_messages(aqt: ModuleType) -> list[Any]:
    from aqt.qt import QMessageBox

    return [box for box in aqt.mw.findChildren(QMessageBox) if box.isVisible()]


def test_closing_the_window_keeps_the_word_in_progress(aqt: ModuleType, window: Any) -> None:
    type_word(window, "כלב")

    window.close()
    assert not window.isVisible()

    assert open_from_tools_menu(aqt) is window
    assert window.isVisible()
    assert typed_word(window) == "כלב"


def test_opening_a_closed_window_loads_a_build_installed_since(
    aqt: ModuleType, window: Any
) -> None:
    page = Path(aqt.mw.addonManager.addonsFolder(ADDON_FOLDER)) / "web" / "index.html"
    built = page.read_text(encoding="utf-8")
    window.close()
    page.write_text(built.replace("<body", '<body data-newer="yes"'), encoding="utf-8")
    try:
        assert open_from_tools_menu(aqt) is window

        wait_until(lambda: evaluate(window, "document.body?.dataset.newer === 'yes'"))
        wait_until(lambda: has_rendered(window))
    finally:
        page.write_text(built, encoding="utf-8")


def test_a_word_in_progress_outlives_its_profiles_window(aqt: ModuleType, window: Any) -> None:
    type_word(window, "כֶּלֶב")
    wait_until(lambda: "כֶּלֶב" in kept_draft(aqt))

    # As a full sync and quitting Anki do.
    unloaded: list[bool] = []
    aqt.mw.unloadProfile(lambda: unloaded.append(True))
    wait_until(lambda: unloaded)
    aqt.mw.loadProfile()

    reopened = open_from_tools_menu(aqt)
    assert reopened is not window
    wait_until(lambda: has_rendered(reopened))
    assert typed_word(reopened) == "כֶּלֶב"


def test_a_window_whose_page_crashes_closes_and_opens_anew_with_its_word(
    aqt: ModuleType, window: Any
) -> None:
    type_word(window, "כלב")
    wait_until(lambda: "כלב" in kept_draft(aqt))

    crash_page(window)
    wait_until(lambda: editor_window(aqt) is None)
    [message] = open_messages(aqt)
    assert message.text() == installed("gui.window").CRASH_MESSAGE
    message.accept()

    reopened = open_from_tools_menu(aqt)
    wait_until(lambda: has_rendered(reopened))
    assert typed_word(reopened) == "כלב"


def test_a_hidden_window_whose_page_crashes_says_nothing(aqt: ModuleType, window: Any) -> None:
    window.close()

    crash_page(window)
    wait_until(lambda: editor_window(aqt) is None)

    assert open_messages(aqt) == []


def test_a_closed_window_answers_its_page_no_more(aqt: ModuleType, window: Any) -> None:
    web = window.web
    aqt.dialogs.closeAll(lambda: None)

    web.onBridgeCmd(ADD_DAG)

    assert aqt.mw.col.find_notes("Word:דג") == []


def test_a_read_and_an_add_wait_until_anki_is_done(
    aqt: ModuleType, window: Any, busy_anki: Callable[[], None]
) -> None:
    replied_to = record_replies(window)

    window.web.onBridgeCmd(bridge_message("read", "GET", "/api/anki/setup"))
    window.web.onBridgeCmd(ADD_DAG)
    wait_past_a_retry()
    assert replied_to() == []
    assert aqt.mw.col.find_notes("Word:דג") == []

    busy_anki()
    wait_until(lambda: replied_to() == ["read", "add"])
    [note_id] = aqt.mw.col.find_notes("Word:דג")
    aqt.mw.col.remove_notes([note_id])


def test_a_request_waits_for_anki_to_reopen_an_exported_collection(
    aqt: ModuleType, window: Any, quick_retry: None
) -> None:
    replied_to = record_replies(window)

    # As exporting the collection leaves it, for a moment after Anki's progress ends.
    aqt.mw.col.close_for_full_sync()
    try:
        window.web.onBridgeCmd(bridge_message("read", "GET", "/api/anki/setup"))
        wait_past_a_retry()
        assert "read" not in replied_to()
    finally:
        aqt.mw.reopen(after_full_sync=True)

    wait_until(lambda: "read" in replied_to())


def test_the_later_of_two_drafts_that_waited_is_kept(
    aqt: ModuleType, window: Any, busy_anki: Callable[[], None]
) -> None:
    replied_to = record_replies(window)

    window.web.onBridgeCmd(bridge_message("older", "POST", "/api/draft", '"כלב"'))
    window.web.onBridgeCmd(bridge_message("newer", "POST", "/api/draft", '"חתול"'))
    assert replied_to() == []
    busy_anki()

    wait_until(lambda: replied_to() == ["older", "newer"])
    assert kept_draft(aqt) == '"חתול"'


def test_an_add_still_waiting_when_the_window_closes_is_never_made(
    aqt: ModuleType, window: Any, busy_anki: Callable[[], None]
) -> None:
    window.web.onBridgeCmd(ADD_DAG)
    aqt.dialogs.closeAll(lambda: None)

    busy_anki()
    wait_past_a_retry()

    assert aqt.mw.col.find_notes("Word:דג") == []


def test_an_answer_that_comes_after_the_window_closes_is_dropped(
    aqt: ModuleType, window: Any, hold_back: HoldBack, monkeypatch: pytest.MonkeyPatch
) -> None:
    from aqt.qt import sip

    # Where Qt sends what a callback raises, as running a script on a deleted page would.
    raised: list[object] = []
    monkeypatch.setattr(sys, "excepthook", lambda *error: raised.append(error))
    release = hold_back("dictionary", "query_entries", {"rows": []})
    web = window.web
    web.onBridgeCmd(bridge_message("a", "POST", "/api/dictionary/entries"))
    aqt.dialogs.closeAll(lambda: None)
    wait_until(lambda: sip.isdeleted(web))

    release()
    run_what_threads_left_for_the_main_one(aqt)

    assert raised == []


def test_quitting_anki_does_not_wait_for_a_slow_answer(window: Any, hold_back: HoldBack) -> None:
    release = hold_back("dictionary", "query_entries", {"rows": []})
    wait_until(lambda: background_threads() == [])
    window.web.onBridgeCmd(bridge_message("a", "POST", "/api/dictionary/entries"))

    # Python waits for any other kind of thread as it exits.
    assert [thread.daemon for thread in background_threads()] == [True]
    release()


@pytest.mark.skipif(sys.platform == "win32", reason="Anki leaves closing to Alt+F4 on Windows")
def test_the_close_shortcut_hides_the_window(aqt: ModuleType, window: Any) -> None:
    from aqt.qt import QKeySequence
    from PyQt6.QtTest import QTest

    window.activateWindow()
    QTest.keySequence(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), QKeySequence(QKeySequence.StandardKey.Close)
    )

    wait_until(lambda: not window.isVisible())
    assert editor_window(aqt) is window


def test_the_menu_item_brings_back_a_window_already_open(aqt: ModuleType, window: Any) -> None:
    assert open_from_tools_menu(aqt) is window


def test_the_top_bar_link_opens_the_window(aqt: ModuleType) -> None:
    assert editor_window(aqt) is None

    click_top_bar_link(aqt)

    wait_until(lambda: editor_window(aqt))
    opened = editor_window(aqt)
    wait_until(lambda: has_rendered(opened))
    aqt.dialogs.closeAll(lambda: None)


def test_the_top_bar_link_brings_back_a_closed_window(aqt: ModuleType, window: Any) -> None:
    window.close()

    click_top_bar_link(aqt)

    wait_until(window.isVisible)
    assert editor_window(aqt) is window


def test_escape_leaves_the_window_open(aqt: ModuleType, window: Any) -> None:
    evaluate(window, "document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}))")
    ask_over_the_bridge(window, "/api/claude/access")

    assert editor_window(aqt) is window


def test_the_window_stays_on_the_editor_when_its_page_is_sent_elsewhere(
    aqt: ModuleType, window: Any
) -> None:
    editor_url = window.web.url()
    refused: list[bool] = []
    window.web.loadFinished.connect(refused.append)

    # A file Anki would serve, beside the editor's page.
    evaluate(window, "location.href = 'fonts/OFL.txt'; 0")
    wait_until(lambda: refused)

    assert refused == [False]
    assert window.web.url() == editor_url


@pytest.mark.parametrize(
    "path",
    ["?a=1", "#a", "/a", "/../version.json", "/../../../../_anki/legacyPageData?id=1"],
)
def test_the_window_loads_no_url_under_or_beside_the_editors(window: Any, path: str) -> None:
    from aqt.qt import QUrl, QWebEnginePage

    url = QUrl(window.web.url().toString() + path)
    typed = QWebEnginePage.NavigationType.NavigationTypeTyped

    assert not window.web.page().acceptNavigationRequest(url, typed, True)


def test_the_window_loads_no_frame(window: Any) -> None:
    from aqt.qt import QWebEnginePage

    typed = QWebEnginePage.NavigationType.NavigationTypeTyped

    assert not window.web.page().acceptNavigationRequest(window.web.url(), typed, False)


def test_a_hidden_window_closes_with_its_profile_too(aqt: ModuleType, window: Any) -> None:
    window.close()
    done: list[bool] = []
    aqt.mw.closeAllWindows(lambda: done.append(True))

    assert done == [True]
    assert editor_window(aqt) is None


def test_the_window_closes_with_its_profile_and_opens_with_the_next(
    aqt: ModuleType, window: Any
) -> None:
    unloaded: list[bool] = []
    aqt.mw.unloadProfile(lambda: unloaded.append(True))
    wait_until(lambda: unloaded)

    assert editor_window(aqt) is None

    aqt.mw.loadProfile()
    reopened = open_from_tools_menu(aqt)
    wait_until(lambda: has_rendered(reopened))


# Vite's launcher is a shell script, which Windows can't start.
@pytest.mark.skipif(
    sys.platform == "win32", reason="`just sandbox-anki-dev` doesn't run on Windows"
)
def test_the_dev_server_replaces_the_built_editor(
    aqt: ModuleType, monkeypatch: pytest.MonkeyPatch
) -> None:
    from aqt.qt import QUrl, QWebEnginePage

    addon_window = installed("gui.window")
    built_url = addon_window.editor_url()
    # So the built editor is back for the next test.
    monkeypatch.setattr(addon_window, "editor_url", addon_window.editor_url)

    with dev_server() as url:
        load_editor_from(url)
        window = open_from_tools_menu(aqt)
        wait_until(lambda: has_rendered(window))

        typed = QWebEnginePage.NavigationType.NavigationTypeTyped
        assert window.web.url() == QUrl(url)
        assert not window.web.page().acceptNavigationRequest(built_url, typed, True)
        aqt.dialogs.closeAll(lambda: None)
