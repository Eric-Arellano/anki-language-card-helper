from pathlib import Path

import pytest

from hebrew_editor.claude_key import read_key
from hebrew_editor_dev.dev_anki import real_anki
from hebrew_editor_dev.install import install_addon, set_claude_key_from_env


def test_the_key_from_env_survives_an_install_without_one(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    install_addon(tmp_path, with_build=False)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-key")
    assert set_claude_key_from_env(tmp_path)

    install_addon(tmp_path, with_build=False)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    assert not set_claude_key_from_env(tmp_path)

    assert read_key(tmp_path / "user_files") == "sk-ant-key"


def test_install_in_leaves_the_other_addons_alone(
    tmp_path: Path, dictionary_index: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    monkeypatch.setattr(real_anki, "DICTIONARY_INDEX", dictionary_index)
    (tmp_path / "prefs21.db").touch()
    ankiconnect = tmp_path / "addons21" / "2055492159" / "__init__.py"
    ankiconnect.parent.mkdir(parents=True)
    ankiconnect.touch()

    real_anki.install_in(tmp_path)

    assert ankiconnect.exists()
    addon = tmp_path / "addons21" / "hebrew_card_helper"
    assert {"__init__.py", "hebrew.sqlite", "web"} <= {path.name for path in addon.iterdir()}


def test_install_in_refuses_a_folder_no_anki_has_used(tmp_path: Path) -> None:
    with pytest.raises(SystemExit, match="Open Anki once first"):
        real_anki.install_in(tmp_path)

    assert not (tmp_path / "addons21").exists()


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
