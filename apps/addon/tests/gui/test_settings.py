from types import ModuleType
from typing import Any

import pytest

from hebrew_editor_dev.paths import CLAUDE_FIXTURES
from hebrew_editor_dev.testing.editor_window import (
    click,
    evaluate,
    installed,
    private_folder,
    record_scripts,
    says,
    type_into,
    type_word,
    typed_word,
    wait_until,
)
from hebrew_editor_dev.testing.fake_anthropic import FakeAnthropic

KEY = "sk-ant-the-learners-key"


def test_a_key_is_saved_used_and_removed_and_never_sent_back_to_the_page(
    aqt: ModuleType, window: Any, anthropic: FakeAnthropic, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(installed("claude.anthropic_api"), "ORIGIN", anthropic.origin)
    scripts = record_scripts(monkeypatch)
    key_file = private_folder(aqt) / "claude-key"
    type_word(window, "ספר")

    click(window, "Settings")
    type_into(window, "Claude key", KEY)
    click(window, "Save key")
    wait_until(lambda: says(window, "Your key worked, so Claude is on."))
    assert key_file.read_text(encoding="utf-8") == KEY
    assert anthropic.requests[-1].headers["x-api-key"] == KEY

    click(window, "Done")
    assert typed_word(window) == "ספר"
    assert not says(window, "Claude is off")

    anthropic.headers = {"content-type": "application/json"}
    anthropic.content = (CLAUDE_FIXTURES / "examples-sefer.json").read_bytes()
    write_examples_for_sefer(window)
    sent = anthropic.requests[-1]
    assert (sent.method, sent.path) == ("POST", "/v1/messages")
    assert sent.headers["x-api-key"] == KEY

    click(window, "Settings")
    wait_until(lambda: says(window, "Your key works."))
    click(window, "Remove key")
    wait_until(lambda: says(window, "Claude is off"))
    assert not key_file.exists()
    assert any("cookbook" in script for script in scripts)
    assert all(KEY not in script for script in scripts)


def write_examples_for_sefer(window: Any) -> None:
    """Ask Claude about the ספר already typed, and wait for the examples of the recorded reply."""
    click(window, "Other")
    type_into(window, "English meaning", "book")
    click(window, "Write with Claude")
    example = "[...document.querySelectorAll('input')].some(({ value }) => value === 'ספר בישול')"
    wait_until(lambda: evaluate(window, example))
