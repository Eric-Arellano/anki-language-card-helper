"""Copies the add-on into a folder, as an Anki runs it."""

import os
import shutil
from pathlib import Path

import hebrew_editor
from hebrew_editor.addon_files import USER_FILES_FOLDER, WEB_FOLDER
from hebrew_editor.claude_key import parse_key, save_key
from hebrew_editor.dictionary import INDEX_FILENAME
from hebrew_editor_dev.paths import EDITOR_BUILD

PACKAGE = Path(hebrew_editor.__file__).parent
# The folder Anki installs the add-on in, and how it knows a newer file replaces an older one. So
# renaming it would leave a learner with both, and the new one without their `user_files/`.
PACKAGE_NAME = "hebrew_card_helper"


def install_addon(
    addon: Path, *, with_build: bool = True, dictionary_index: Path | None = None
) -> None:
    """Make the folder `addon` a copy of the add-on, with the built editor. Without
    `dictionary_index`, the add-on can't look words up."""
    if with_build and not (EDITOR_BUILD / "index.html").is_file():
        raise FileNotFoundError("There is no built editor yet. Run `pnpm build` first.")
    if addon.exists():
        _remove_last_install(addon)
    copy_addon(addon, with_build=with_build, dictionary_index=dictionary_index)


def copy_addon(folder: Path, *, with_build: bool, dictionary_index: Path | None) -> None:
    """Copy what a learner's Anki runs into `folder`, beside whatever it already holds."""
    shutil.copytree(
        PACKAGE,
        folder,
        ignore=shutil.ignore_patterns("__pycache__", USER_FILES_FOLDER),
        dirs_exist_ok=True,
    )
    if with_build:
        shutil.copytree(EDITOR_BUILD, folder / WEB_FOLDER)
    if dictionary_index is not None:
        shutil.copyfile(dictionary_index, folder / INDEX_FILENAME)


def set_claude_key_from_env(addon: Path) -> bool:
    """Give the installed add-on the key in `ANTHROPIC_API_KEY`, as its key dialog would. False when
    there is none, which leaves the add-on's own key."""
    key = parse_key(os.environ.get("ANTHROPIC_API_KEY", ""))
    if key is None:
        return False
    save_key(addon / USER_FILES_FOLDER, key)
    return True


# Anki's own update keeps `user_files/` too.
def _remove_last_install(addon: Path) -> None:
    for path in addon.iterdir():
        if path.name == USER_FILES_FOLDER:
            continue
        if path.is_dir():
            shutil.rmtree(path)
        else:
            path.unlink()
