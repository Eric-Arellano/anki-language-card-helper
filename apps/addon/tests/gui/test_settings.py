from types import ModuleType
from typing import Any

import pytest

from hebrew_editor_dev.testing.editor_window import (
    click,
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


def test_a_key_is_saved_and_removed_in_settings_over_a_word_in_progress(
    aqt: ModuleType, window: Any, anthropic: FakeAnthropic, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(installed("anthropic_api"), "ORIGIN", anthropic.origin)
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

    click(window, "Settings")
    wait_until(lambda: says(window, "Your key works."))
    click(window, "Remove key")
    wait_until(lambda: says(window, "Claude is off"))
    assert not key_file.exists()
    assert scripts
    assert all(KEY not in script for script in scripts)
