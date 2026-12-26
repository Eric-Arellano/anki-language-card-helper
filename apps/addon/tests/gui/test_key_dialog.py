import base64
import re
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor_dev.paths import CLAUDE_FIXTURES
from hebrew_editor_dev.testing.editor_window import (
    HoldBack,
    choose_from_tools_menu,
    click,
    evaluate,
    installed,
    private_folder,
    run_what_threads_left_for_the_main_one,
    says,
    type_into,
    type_word,
    wait_until,
)
from hebrew_editor_dev.testing.fake_anthropic import FakeAnthropic

KEY = "sk-ant-the-learners-key"


def open_key_dialog(aqt: ModuleType) -> Any:
    choose_from_tools_menu(aqt, installed("gui.key_dialog").KEY_DIALOG_TITLE)
    return key_dialog_in(aqt)


def key_dialog_in(aqt: ModuleType) -> Any:
    """The key dialog, or None when it is closed."""
    return aqt.dialogs.getInstance(installed("gui.key_dialog").KEY_DIALOG_NAME)


@pytest.fixture
def key_dialog(
    aqt: ModuleType, window: Any, anthropic: FakeAnthropic, monkeypatch: pytest.MonkeyPatch
) -> Any:
    """The key dialog, over an open editor with no key. Anthropic takes any key by default."""
    monkeypatch.setattr(installed("anthropic_api"), "ORIGIN", anthropic.origin)
    return open_key_dialog(aqt)


def save_key(dialog: Any, key: str) -> None:
    dialog.key_input.setText(key)
    dialog.save_button.click()
    wait_until(dialog.key_input.isEnabled)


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
    menu_item = installed("gui.key_dialog").KEY_DIALOG_TITLE
    wait_until(lambda: says(window, f"choose “{menu_item}” in Anki's Tools menu"))


def test_removing_the_key_turns_claude_off(aqt: ModuleType, window: Any, key_dialog: Any) -> None:
    save_key(key_dialog, KEY)
    wait_until(lambda: not says(window, "Claude is off"))

    key_dialog.remove_button.click()

    wait_until(lambda: says(window, "Claude is off"))
    assert not (private_folder(aqt) / "claude-key").exists()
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

    reopened = open_key_dialog(aqt)

    assert reopened.remove_button.isVisible()
    assert not reopened.setup_help.isVisible()
    assert not reopened.save_button.isEnabled()
    assert reopened.saved_key_status.text() == "Checking your key…"
    wait_until(lambda: reopened.saved_key_status.text() == message)


def test_a_key_removed_during_its_check_stays_removed(
    aqt: ModuleType, key_dialog: Any, hold_back: HoldBack
) -> None:
    save_key(key_dialog, KEY)
    key_dialog.close()
    release = hold_back("gui.key_dialog", "check_key", "accepted")
    reopened = open_key_dialog(aqt)
    reopened.remove_button.click()
    release()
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
    assert (private_folder(aqt) / "claude-key").read_text(encoding="utf-8") == KEY


def test_replacing_a_key_says_the_old_one_can_go(key_dialog: Any) -> None:
    save_key(key_dialog, KEY)
    save_key(key_dialog, KEY)
    assert not key_dialog.feedback.isVisible()

    save_key(key_dialog, "sk-ant-another")

    assert "delete your old key" in key_dialog.feedback.text()


def test_a_bar_moves_while_a_pasted_key_is_checked(key_dialog: Any, hold_back: HoldBack) -> None:
    release = hold_back("gui.key_dialog", "check_key", "unreachable")
    assert not key_dialog.checking_bar.isVisible()

    key_dialog.key_input.setText(KEY)
    key_dialog.save_button.click()
    assert key_dialog.checking_bar.isVisible()
    first_frame = key_dialog.checking_bar.grab().toImage()
    wait_until(lambda: key_dialog.checking_bar.grab().toImage() != first_frame)

    release()
    wait_until(key_dialog.key_input.isEnabled)
    assert not key_dialog.checking_bar.isVisible()
    assert "Anthropic didn't answer" in key_dialog.feedback.text()


def test_closing_the_key_dialog_during_the_check_keeps_no_key(
    aqt: ModuleType, key_dialog: Any, hold_back: HoldBack
) -> None:
    release = hold_back("gui.key_dialog", "check_key", "accepted")
    key_dialog.key_input.setText(KEY)
    key_dialog.save_button.click()
    key_dialog.close()
    assert key_dialog_in(aqt) is None

    release()
    run_what_threads_left_for_the_main_one(aqt)

    assert not (private_folder(aqt) / "claude-key").exists()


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
