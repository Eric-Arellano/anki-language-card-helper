from pathlib import Path

import pytest

from hebrew_editor.addon_files import private_folder_in
from hebrew_editor.claude_key import read_key
from hebrew_editor_dev import install
from hebrew_editor_dev.dev_anki import real_anki
from hebrew_editor_dev.dev_anki.data_folder import addon_path
from hebrew_editor_dev.install import install_addon, set_claude_key_from_env


def test_the_key_from_env_survives_an_install_without_one(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    addon = addon_path(tmp_path)
    install_addon(addon, with_build=False)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-key")
    assert set_claude_key_from_env(tmp_path)

    install_addon(addon, with_build=False)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    assert not set_claude_key_from_env(tmp_path)

    assert read_key(private_folder_in(tmp_path)) == "sk-ant-key"


def test_install_in_adds_the_addon_and_the_key_beside_the_other_addons(
    tmp_path: Path, dictionary_index: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-key")
    monkeypatch.setattr(real_anki, "DICTIONARY_INDEX", dictionary_index)
    (tmp_path / "prefs21.db").touch()
    ankiconnect = tmp_path / "addons21" / "2055492159" / "__init__.py"
    ankiconnect.parent.mkdir(parents=True)
    ankiconnect.touch()

    real_anki.install_in(tmp_path)

    assert ankiconnect.exists()
    addon = tmp_path / "addons21" / "hebrew_card_helper"
    assert {"__init__.py", "hebrew.sqlite", "web"} <= {path.name for path in addon.iterdir()}
    assert read_key(private_folder_in(tmp_path)) == "sk-ant-key"


def test_install_in_keeps_the_last_addon_when_there_is_no_built_editor(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(install, "EDITOR_BUILD", tmp_path / "build")
    (tmp_path / "prefs21.db").touch()
    last = tmp_path / "addons21" / "hebrew_card_helper" / "__init__.py"
    last.parent.mkdir(parents=True)
    last.touch()

    with pytest.raises(SystemExit, match="Run `pnpm build` first"):
        real_anki.install_in(tmp_path)

    assert last.exists()


def test_install_in_refuses_a_folder_no_anki_has_used(tmp_path: Path) -> None:
    with pytest.raises(SystemExit, match="Open Anki once first"):
        real_anki.install_in(tmp_path)

    assert not (tmp_path / "addons21").exists()


def test_installing_the_addon_again_leaves_nothing_of_the_last(tmp_path: Path) -> None:
    addon = tmp_path / "addon"
    install_addon(addon, with_build=False)
    # Where an older version kept the Claude key.
    (addon / "user_files").mkdir()
    (addon / "gone.py").touch()

    install_addon(addon, with_build=False)

    assert not (addon / "user_files").exists()
    assert not (addon / "gone.py").exists()
    assert (addon / "note-type.json").exists()
