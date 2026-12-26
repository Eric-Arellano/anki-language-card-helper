"""The add-on inside Anki desktop, headless, installed as a learner's Anki holds it."""

import base64
import json
import os
import re
import shutil
import sys
import threading
import time
from collections.abc import Callable, Iterator
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor.dev_anki.data_folder import (
    ADDON_FOLDER,
    DEV_ONLY,
    addon_path,
    install_addon,
    make_data_folder,
)
from hebrew_editor.dev_anki.dev_server import dev_server, load_editor_from
from hebrew_editor.packaging.addon_file import PACKAGE_NAME, write_addon_file
from hebrew_editor.sandbox.claude import CLAUDE_FIXTURES
from hebrew_editor.sandbox.collection import MEDIA_FIXTURES, TONE
from hebrew_editor.sandbox.fake_anthropic import FakeAnthropic

TIMEOUT_SECONDS = 30
# Where the word is typed.
FIRST_FIELD = "document.querySelector('input')"


@pytest.fixture(scope="module")
def downloads(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """The folder that stands in for the real Downloads, which no test may read."""
    return tmp_path_factory.mktemp("downloads")


@pytest.fixture(scope="module")
def aqt(
    tmp_path_factory: pytest.TempPathFactory, dictionary_index: Path, downloads: Path
) -> Iterator[ModuleType]:
    """Anki, running on a data folder that holds the starter deck and the add-on."""
    # Set before the import, because `aqt` and Qt read them as they load. Without the key, this
    # would hand its launch to my real Anki.
    assert "aqt" not in sys.modules, "another test imported aqt first"
    os.environ["QT_QPA_PLATFORM"] = "offscreen"
    # The offscreen window has no GPU surface, and Chromium fills the log with failures to get one.
    os.environ["QTWEBENGINE_CHROMIUM_FLAGS"] = "--disable-gpu"
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-test-{os.getpid()}"
    import aqt

    base = tmp_path_factory.mktemp("anki") / "base"
    make_data_folder(base)
    install_addon(addon_path(base), dictionary_index=dictionary_index)
    # Held here, since Qt stops when Python drops the app.
    app = aqt._run(["anki", "-b", str(base)], exec=False)
    assert app is not None
    wait_until(lambda: aqt.mw.state == "deckBrowser")
    installed("window").downloads_folder = lambda: downloads
    yield aqt
    from aqt.qt import sip

    # Python can crash as it exits if any of Anki's web pages is still alive.
    aqt.mw.unloadProfileAndExit()
    wait_until(lambda: sip.isdeleted(aqt.mw))


@pytest.fixture
def window(aqt: ModuleType) -> Iterator[Any]:
    """The editor's window, once its page has read the collection, with no word in progress."""
    # The last test may have left one.
    shutil.rmtree(user_files(aqt), ignore_errors=True)
    window = open_from_tools_menu(aqt)
    wait_until(lambda: has_rendered(window))
    yield window
    aqt.dialogs.closeAll(lambda: None)


def user_files(aqt: ModuleType) -> Path:
    return Path(aqt.mw.addonManager.addonsFolder(ADDON_FOLDER)) / "user_files"


def installed(module: str) -> Any:
    """A module of the add-on as Anki loaded it, which isn't the one this file could import."""
    return sys.modules[f"{ADDON_FOLDER}.{module}"]


def choose_from_tools_menu(aqt: ModuleType, label: str) -> None:
    [action] = [action for action in aqt.mw.form.menuTools.actions() if action.text() == label]
    action.trigger()


def open_from_tools_menu(aqt: ModuleType) -> Any:
    choose_from_tools_menu(aqt, "Hebrew card helper")
    return aqt.dialogs.getInstance("hebrewCardHelper")


def click_top_bar_link(aqt: ModuleType) -> None:
    link = "document.querySelector('.toolbar [aria-label=\"Hebrew card helper\"]')"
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


def evaluate(window: Any, script: str) -> Any:
    return evaluate_in(window.web, script)


def evaluate_in(webview: Any, script: str) -> Any:
    results: list[object] = []
    webview.page().runJavaScript(script, results.append)
    wait_until(lambda: results)
    return results[0]


def has_rendered(window: Any) -> bool:
    # The page renders only once it has asked the collection for a word in progress.
    return evaluate(window, f"{FIRST_FIELD} !== null")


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


def test_the_bridge_answers_the_page(window: Any) -> None:
    reply = ask_over_the_bridge(window, "/api/claude/access")

    assert reply == {"status": 200, "headers": {}, "body": {"kind": "noKey"}}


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


def kept_draft(aqt: ModuleType) -> str:
    file = user_files(aqt) / "drafts" / f"{aqt.mw.pm.name}.json"
    return file.read_text(encoding="utf-8") if file.exists() else ""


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


def test_a_word_is_added_then_saved_and_anki_hears_of_both(aqt: ModuleType, window: Any) -> None:
    from aqt.operations import OpChanges

    heard: list[OpChanges] = []

    def hear(changes: OpChanges, _initiator: object) -> None:
        heard.append(changes)

    aqt.gui_hooks.operation_did_execute.append(hear)
    type_word(window, "דג")
    click(window, "Other")
    type_into(window, "Hebrew word, with niqqud", "דָּג")
    type_into(window, "English meaning", "fish")
    click(window, "No image for this word")
    wait_until(lambda: kept_draft(aqt))
    click(window, "Add")
    click(window, "Add to deck")
    wait_until(lambda: aqt.mw.col.find_notes("Word:דג"))
    wait_until(lambda: heard)

    [note_id] = aqt.mw.col.find_notes("Word:דג")
    assert aqt.mw.col.get_note(note_id)["Word pointed"] == "דָּג"
    assert "Add Note" in aqt.mw.form.actionUndo.text()
    wait_until(lambda: not kept_draft(aqt))

    heard.clear()
    type_into(window, "English meaning", "carp")
    click(window, "Save")
    click(window, "Save changes")
    wait_until(lambda: heard)
    assert "carp" in aqt.mw.col.get_note(note_id)["Meanings"]
    wait_until(lambda: not kept_draft(aqt))

    aqt.gui_hooks.operation_did_execute.remove(hear)
    aqt.mw.col.remove_notes([note_id])


def test_installing_the_addon_again_keeps_its_user_files(tmp_path: Path) -> None:
    addon = tmp_path / "addon"
    install_addon(addon, with_build=False)
    (addon / "user_files").mkdir()
    (addon / "user_files" / "draft.json").write_text("{}", encoding="utf-8")
    (addon / "gone.py").touch()

    install_addon(addon, with_build=False)

    assert (addon / "user_files" / "draft.json").exists()
    assert not (addon / "gone.py").exists()
    assert (addon / "note-type.json").exists()


def test_anki_installs_the_file_a_release_ships(
    aqt: ModuleType, tmp_path: Path, dictionary_index: Path
) -> None:
    from aqt.addons import InstallOk

    file = tmp_path / "hebrew-card-helper.ankiaddon"
    write_addon_file(file, version="0.1.0", dictionary_index=dictionary_index)

    addons = aqt.mw.addonManager
    assert addons.install(str(file)) == InstallOk(
        name="Hebrew card helper", conflicts=set(), compatible=True
    )
    assert addons.addon_meta(PACKAGE_NAME).human_version == "0.1.0"
    installed = Path(addons.addonsFolder(PACKAGE_NAME))
    shipped = {path.name for path in installed.iterdir()}
    assert shipped >= {"__init__.py", "hebrew.sqlite", "LICENSE", "LICENSE-dictionary.txt", "web"}
    assert shipped.isdisjoint({"__pycache__", "user_files", *DEV_ONLY})
    assert {"index.html", "licenses.md"} <= {path.name for path in (installed / "web").iterdir()}


def test_a_closed_window_answers_its_page_no_more(aqt: ModuleType, window: Any) -> None:
    web = window.web
    aqt.dialogs.closeAll(lambda: None)
    body = json.dumps({"fields": {"Word": "דג"}, "allowDuplicate": False})

    web.onBridgeCmd(bridge_message("a", "POST", "/api/anki/notes", body))

    assert aqt.mw.col.find_notes("Word:דג") == []


def test_an_answer_that_comes_after_the_window_closes_is_dropped(
    aqt: ModuleType, window: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    from aqt.qt import sip

    # Where Qt sends what a callback raises, as running a script on a deleted page would.
    raised: list[object] = []
    monkeypatch.setattr(sys, "excepthook", lambda *error: raised.append(error))
    may_answer = threading.Event()
    answered = threading.Event()

    def answer_slowly(_index: Path, _query: object) -> object:
        may_answer.wait(TIMEOUT_SECONDS)
        answered.set()
        return {"rows": [], "staleIndex": False}

    monkeypatch.setattr(installed("dictionary"), "query_entries", answer_slowly)
    web = window.web
    web.onBridgeCmd(bridge_message("a", "POST", "/api/dictionary/entries"))
    aqt.dialogs.closeAll(lambda: None)
    wait_until(lambda: sip.isdeleted(web))

    may_answer.set()
    wait_until(answered.is_set)
    run_what_threads_left_for_the_main_one(aqt)

    assert raised == []


def test_the_page_hears_that_a_background_answer_failed(
    window: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(_downloads: Path) -> object:
        raise OSError

    monkeypatch.setattr(installed("forvo"), "list_downloads", fail)

    assert ask_over_the_bridge(window, "/api/forvo/downloads") == {
        "status": 500,
        "headers": {},
        "body": {"message": "Internal Error"},
    }


def background_threads() -> list[threading.Thread]:
    name = installed("background").THREAD_NAME
    return [thread for thread in threading.enumerate() if thread.name == name]


def run_what_threads_left_for_the_main_one(aqt: ModuleType) -> None:
    wait_until(lambda: background_threads() == [])
    # Anki calls back in the order it was asked to.
    called_back: list[object] = []
    aqt.mw.taskman.run_on_main(lambda: called_back.append(None))
    wait_until(lambda: called_back)


def test_quitting_anki_does_not_wait_for_a_slow_answer(
    window: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    may_answer = threading.Event()
    monkeypatch.setattr(
        installed("dictionary"), "query_entries", lambda *_: may_answer.wait(TIMEOUT_SECONDS)
    )
    wait_until(lambda: background_threads() == [])
    window.web.onBridgeCmd(bridge_message("a", "POST", "/api/dictionary/entries"))

    # Python waits for any other kind of thread as it exits.
    assert [thread.daemon for thread in background_threads()] == [True]
    may_answer.set()


KEY = "sk-ant-the-learners-key"
KEY_MENU_ITEM = "Set up Claude for Hebrew card helper"


@pytest.fixture
def key_dialog(
    aqt: ModuleType, window: Any, anthropic: FakeAnthropic, monkeypatch: pytest.MonkeyPatch
) -> Any:
    """The key dialog, over an open editor with no key. Anthropic takes any key by default."""
    monkeypatch.setattr(installed("anthropic_api"), "ORIGIN", anthropic.origin)
    choose_from_tools_menu(aqt, KEY_MENU_ITEM)
    return aqt.dialogs.getInstance("hebrewCardHelperClaudeKey")


def save_key(dialog: Any, key: str) -> None:
    dialog.key_input.setText(key)
    dialog.save_button.click()
    wait_until(dialog.key_input.isEnabled)


def says(window: Any, text: str) -> bool:
    return evaluate(window, f"document.body.innerText.includes({json.dumps(text)})")


def test_a_saved_key_turns_claude_on_and_never_reaches_the_page(
    window: Any, key_dialog: Any, anthropic: FakeAnthropic, monkeypatch: pytest.MonkeyPatch
) -> None:
    scripts = record_scripts(monkeypatch)
    assert key_dialog.setup_help.isVisible()
    assert not key_dialog.remove_button.isVisible()
    assert says(window, "Claude is off")

    save_key(key_dialog, f" {KEY}\n")

    assert key_dialog.saved_key_status.text() == "✓ Your key worked, so Claude is on."
    assert key_dialog.key_input.text() == ""
    wait_until(lambda: not says(window, "Claude is off"))

    anthropic.headers = {"content-type": "application/json"}
    anthropic.content = (CLAUDE_FIXTURES / "suggest-sefer.json").read_bytes()
    suggest_for_sefer(window)

    sent = anthropic.requests[-1]
    assert (sent.method, sent.path) == ("POST", "/v1/messages")
    assert sent.headers["x-api-key"] == KEY
    assert any("cookbook" in script for script in scripts)
    assert all(KEY not in script for script in scripts)


def test_a_refused_key_sends_the_learner_to_the_tools_menu(
    window: Any, key_dialog: Any, anthropic: FakeAnthropic
) -> None:
    save_key(key_dialog, KEY)
    wait_until(lambda: not says(window, "Claude is off"))
    anthropic.status = 401
    anthropic.headers = {"content-type": "application/json"}
    anthropic.content = (CLAUDE_FIXTURES / "invalid-api-key.json").read_bytes()

    fill_in_sefer(window)
    click(window, "Suggest with Claude")

    # The header is Svelte's, and the menu item Python's.
    wait_until(lambda: says(window, f"choose “{KEY_MENU_ITEM}” in Anki's Tools menu"))


def test_removing_the_key_turns_claude_off(aqt: ModuleType, window: Any, key_dialog: Any) -> None:
    save_key(key_dialog, KEY)
    wait_until(lambda: not says(window, "Claude is off"))

    key_dialog.remove_button.click()

    wait_until(lambda: says(window, "Claude is off"))
    assert not (user_files(aqt) / "claude-key").exists()
    assert key_dialog.setup_help.isVisible()
    assert not key_dialog.remove_button.isVisible()


@pytest.mark.parametrize(
    ("status", "message"),
    [
        (200, "✓ Your key works."),
        (401, "Your key doesn't work anymore."),
        (529, "Your key is saved, but Anthropic couldn't check the key just now."),
    ],
)
def test_reopening_the_key_dialog_checks_the_saved_key_again(
    aqt: ModuleType, key_dialog: Any, anthropic: FakeAnthropic, status: int, message: str
) -> None:
    save_key(key_dialog, KEY)
    key_dialog.close()
    anthropic.status = status

    choose_from_tools_menu(aqt, KEY_MENU_ITEM)
    reopened = aqt.dialogs.getInstance("hebrewCardHelperClaudeKey")

    assert reopened.remove_button.isVisible()
    assert not reopened.setup_help.isVisible()
    assert not reopened.save_button.isEnabled()
    assert reopened.saved_key_status.text() == "Checking your key…"
    wait_until(lambda: reopened.saved_key_status.text() == message)


def test_a_key_removed_during_its_check_stays_removed(
    aqt: ModuleType, key_dialog: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    save_key(key_dialog, KEY)
    key_dialog.close()
    may_answer = threading.Event()

    def check_slowly(_key: str) -> str:
        may_answer.wait(TIMEOUT_SECONDS)
        return "accepted"

    monkeypatch.setattr(installed("key_dialog"), "check_key", check_slowly)
    choose_from_tools_menu(aqt, KEY_MENU_ITEM)
    reopened = aqt.dialogs.getInstance("hebrewCardHelperClaudeKey")
    reopened.remove_button.click()
    may_answer.set()
    run_what_threads_left_for_the_main_one(aqt)

    assert reopened.setup_help.isVisible()
    assert reopened.saved_key_status.text() == "Checking your key…"


@pytest.mark.parametrize(
    ("status", "pasted", "message"),
    [
        (401, "sk-ant-mistyped", "Anthropic didn't accept the key"),
        (529, "sk-ant-new", "Anthropic couldn't check the key"),
        (200, "not a key", "isn't a key"),
    ],
)
def test_a_key_that_cannot_be_checked_leaves_the_last_one(
    aqt: ModuleType,
    key_dialog: Any,
    anthropic: FakeAnthropic,
    status: int,
    pasted: str,
    message: str,
) -> None:
    save_key(key_dialog, KEY)
    anthropic.status = status

    save_key(key_dialog, pasted)

    assert message in key_dialog.feedback.text()
    assert key_dialog.key_input.text() == pasted
    assert (user_files(aqt) / "claude-key").read_text(encoding="utf-8") == KEY


def test_replacing_a_key_says_the_old_one_can_go(key_dialog: Any) -> None:
    save_key(key_dialog, KEY)
    save_key(key_dialog, KEY)
    assert not key_dialog.feedback.isVisible()

    save_key(key_dialog, "sk-ant-another")

    assert "delete your old key" in key_dialog.feedback.text()


def test_a_bar_moves_while_a_pasted_key_is_checked(
    key_dialog: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    may_answer = threading.Event()

    def check_slowly(_key: str) -> str:
        may_answer.wait(TIMEOUT_SECONDS)
        return "unreachable"

    monkeypatch.setattr(installed("key_dialog"), "check_key", check_slowly)
    assert not key_dialog.checking_bar.isVisible()

    key_dialog.key_input.setText(KEY)
    key_dialog.save_button.click()
    assert key_dialog.checking_bar.isVisible()
    first_frame = key_dialog.checking_bar.grab().toImage()
    wait_until(lambda: key_dialog.checking_bar.grab().toImage() != first_frame)

    may_answer.set()
    wait_until(key_dialog.key_input.isEnabled)
    assert not key_dialog.checking_bar.isVisible()
    assert "Anthropic didn't answer" in key_dialog.feedback.text()


def test_closing_the_key_dialog_during_the_check_keeps_no_key(
    aqt: ModuleType, key_dialog: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    may_answer = threading.Event()

    def check_slowly(_key: str) -> str:
        may_answer.wait(TIMEOUT_SECONDS)
        return "accepted"

    monkeypatch.setattr(installed("key_dialog"), "check_key", check_slowly)
    key_dialog.key_input.setText(KEY)
    key_dialog.save_button.click()
    key_dialog.close()
    assert aqt.dialogs.getInstance("hebrewCardHelperClaudeKey") is None

    may_answer.set()
    run_what_threads_left_for_the_main_one(aqt)

    assert not (user_files(aqt) / "claude-key").exists()


def record_scripts(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Every script the page is sent from here on, with any bytes in it as text."""
    web_view = installed("window").EditorWebView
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


def fill_in_sefer(window: Any) -> None:
    type_word(window, "ספר")
    click(window, "Other")
    type_into(window, "English meaning", "book")


def suggest_for_sefer(window: Any) -> None:
    """Ask Claude about סֵפֶר, and wait for the examples of the recorded reply."""
    fill_in_sefer(window)
    click(window, "Suggest with Claude")
    example = "[...document.querySelectorAll('input')].some(({ value }) => value === 'ספר בישול')"
    wait_until(lambda: evaluate(window, example))


def test_a_word_is_looked_up_in_wiktionary(window: Any) -> None:
    # Not in the starter deck, whose own words show their niqqud without a lookup.
    type_word(window, "ספר")

    wait_until(lambda: evaluate(window, "document.body.innerText.includes('סֵפֶר')"))


def test_a_forvo_download_attaches_itself_once_the_learner_comes_back(
    aqt: ModuleType, window: Any, downloads: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    forvo = installed("forvo")
    list_downloads = forvo.list_downloads
    listings: list[Any] = []

    def list_and_record(folder: Path) -> Any:
        listings.append(list_downloads(folder))
        return listings[-1]

    monkeypatch.setattr(forvo, "list_downloads", list_and_record)
    type_word(window, "דג")
    wait_until(lambda: listings)
    assert listings == [{"kind": "listed", "filenames": []}]

    # As going to the browser and back does.
    aqt.mw.activateWindow()
    recording = downloads / "pronunciation_he_דג.mp3"
    shutil.copyfile(TONE, recording)
    try:
        window.activateWindow()
        player = "document.querySelector('audio[aria-label=\"Recording\"]')"
        wait_until(lambda: evaluate(window, f"!!{player}?.src.startsWith('blob:')"))
        assert evaluate(window, "document.body.innerText.includes('from Downloads')")
    finally:
        recording.unlink()


def test_downloads_is_found_where_qt_says(aqt: ModuleType) -> None:
    from aqt.qt import QStandardPaths

    # The add-on's own code, since the `aqt` fixture replaced the function.
    from hebrew_editor import window

    expected, *_ = QStandardPaths.standardLocations(
        QStandardPaths.StandardLocation.DownloadLocation
    )
    assert window.downloads_folder() == Path(expected)


@pytest.mark.skipif(sys.platform == "win32", reason="Anki leaves closing to Alt+F4 on Windows")
def test_the_close_shortcut_hides_the_window(aqt: ModuleType, window: Any) -> None:
    from aqt.qt import QKeySequence
    from PyQt6.QtTest import QTest

    window.activateWindow()
    QTest.keySequence(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), QKeySequence(QKeySequence.StandardKey.Close)
    )

    wait_until(lambda: not window.isVisible())
    assert aqt.dialogs.getInstance("hebrewCardHelper") is window


def test_the_menu_item_brings_back_a_window_already_open(aqt: ModuleType, window: Any) -> None:
    assert open_from_tools_menu(aqt) is window


def test_the_top_bar_link_opens_the_window(aqt: ModuleType) -> None:
    assert aqt.dialogs.getInstance("hebrewCardHelper") is None

    click_top_bar_link(aqt)

    wait_until(lambda: aqt.dialogs.getInstance("hebrewCardHelper"))
    opened = aqt.dialogs.getInstance("hebrewCardHelper")
    wait_until(lambda: has_rendered(opened))
    aqt.dialogs.closeAll(lambda: None)


def test_the_top_bar_link_brings_back_a_closed_window(aqt: ModuleType, window: Any) -> None:
    window.close()

    click_top_bar_link(aqt)

    wait_until(window.isVisible)
    assert aqt.dialogs.getInstance("hebrewCardHelper") is window


def test_escape_leaves_the_window_open(aqt: ModuleType, window: Any) -> None:
    evaluate(window, "document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}))")
    ask_over_the_bridge(window, "/api/claude/access")

    assert aqt.dialogs.getInstance("hebrewCardHelper") is window


def test_a_button_on_the_page_may_copy_to_the_clipboard(window: Any) -> None:
    from aqt.qt import QPoint, Qt
    from PyQt6.QtTest import QTest

    # A real click, since Chromium asks for permission otherwise. The offscreen platform has a
    # clipboard of its own, so this leaves the real one alone.
    evaluate(
        window,
        """
        const button = document.createElement('button');
        button.style = 'position: fixed; inset: 0; z-index: 999';
        button.onclick = () =>
          navigator.clipboard.writeText('כלב').then(() => (window.copied = true));
        document.body.append(button);
        """,
    )
    # PyQt's types miss that this is static.
    QTest.mouseClick(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), Qt.MouseButton.LeftButton, pos=QPoint(200, 200)
    )

    wait_until(lambda: evaluate(window, "window.copied === true"))


def test_a_right_click_can_paste_into_a_field(aqt: ModuleType, window: Any) -> None:
    from aqt.qt import QMenu, QPoint, Qt
    from PyQt6.QtTest import QTest

    # The offscreen platform has a clipboard of its own, so this leaves the real one alone.
    aqt.mw.app.clipboard().setText("כלב")
    x, y = evaluate(
        window,
        f"""
        const box = {FIRST_FIELD}.getBoundingClientRect();
        [box.x + box.width / 2, box.y + box.height / 2]
        """,
    )
    QTest.mouseClick(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), Qt.MouseButton.RightButton, pos=QPoint(int(x), int(y))
    )
    wait_until(lambda: window.web.findChildren(QMenu))
    [menu] = window.web.findChildren(QMenu)
    [paste] = [action for action in menu.actions() if action.text() == "Paste"]
    paste.trigger()
    menu.close()

    wait_until(lambda: typed_word(window) == "כלב")


def test_a_right_click_on_ankis_own_page_gains_no_paste(aqt: ModuleType) -> None:
    from aqt.qt import QMenu

    menu = QMenu()
    aqt.gui_hooks.webview_will_show_context_menu(aqt.mw.web, menu)

    assert menu.actions() == []


@pytest.mark.parametrize(
    ("file", "attached"),
    [
        (MEDIA_FIXTURES / "school.jpg", "img[alt='Attachment 1']"),
        (TONE, "audio[aria-label='Recording']"),
    ],
    ids=["picture", "recording"],
)
def test_a_dropped_file_is_attached(window: Any, file: Path, attached: str) -> None:
    drop(window, file)

    wait_until(lambda: evaluate(window, f'document.querySelector("{attached}") !== null'))


def test_a_dropped_recording_is_leveled(window: Any) -> None:
    """Anki's browser leaves out some audio formats, so this checks that it decodes an MP3."""
    # The page may not `fetch` a blob URL, so this reads the bytes as it makes one.
    evaluate(
        window,
        """const createObjectURL = URL.createObjectURL;
        URL.createObjectURL = (blob) => {
          blob.arrayBuffer().then((buffer) => (window.played = [...new Uint8Array(buffer)]));
          return createObjectURL(blob);
        }; 0""",
    )

    drop(window, TONE)

    wait_until(lambda: evaluate(window, "window.played !== undefined"))
    played = bytes(int(byte) for byte in evaluate(window, "window.played"))
    assert len(played) == TONE.stat().st_size
    assert played != TONE.read_bytes()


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
    assert aqt.dialogs.getInstance("hebrewCardHelper") is None


def test_the_window_closes_with_its_profile_and_opens_with_the_next(
    aqt: ModuleType, window: Any
) -> None:
    unloaded: list[bool] = []
    aqt.mw.unloadProfile(lambda: unloaded.append(True))
    wait_until(lambda: unloaded)

    assert aqt.dialogs.getInstance("hebrewCardHelper") is None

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

    addon_window = installed("window")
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
