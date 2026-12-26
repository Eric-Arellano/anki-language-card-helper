"""What Anki's web server gives a script on a card, which runs in Anki's main window."""

import json
from collections.abc import Iterator
from pathlib import Path
from types import ModuleType

import pytest

from hebrew_editor.addon_files import USER_FILES_FOLDER, WEB_FOLDER
from hebrew_editor.claude_key import KEY_FILENAME, remove_key, save_key
from hebrew_editor_dev.dev_anki.data_folder import ADDON_FOLDER
from hebrew_editor_dev.paths import EDITOR_BUILD
from hebrew_editor_dev.testing.editor_window import evaluate_in, user_files, wait_until


def fetch_statuses(aqt: ModuleType, paths: list[str]) -> dict[str, int]:
    """The status a card's script gets for each of these paths in the add-on's folder."""
    page = aqt.mw.web
    # Anki's deck list, which would drop these requests as it loads.
    wait_until(lambda: evaluate_in(page, "document.querySelector('.deck') !== null"))
    evaluate_in(
        page,
        f"""
        window.statuses = undefined;
        Promise.all({json.dumps(paths)}.map(async (path) =>
          [path, (await fetch('/_addons/{ADDON_FOLDER}/' + path)).status]
        )).then((entries) => (window.statuses = Object.fromEntries(entries)));
        0
        """,
    )
    wait_until(lambda: evaluate_in(page, "window.statuses !== undefined"))
    return evaluate_in(page, "window.statuses")


@pytest.fixture
def private_files(aqt: ModuleType) -> Iterator[list[Path]]:
    """A Claude key and a word in progress, as paths in `user_files/`."""
    folder = user_files(aqt)
    save_key(folder, "sk-ant-dummy")
    draft = folder / "drafts" / "dummy.json"
    draft.parent.mkdir(exist_ok=True)
    draft.write_text("{}", encoding="utf-8")
    yield [Path(KEY_FILENAME), draft.relative_to(folder)]
    remove_key(folder)
    draft.unlink()


# Windows takes a backslash too.
@pytest.mark.parametrize("slash", ["%2f", "%5c"])
def test_a_card_cannot_read_the_key_or_the_word_in_progress(
    aqt: ModuleType, private_files: list[Path], slash: str
) -> None:
    paths = [
        f"{folder}..{slash}{USER_FILES_FOLDER}{slash}{slash.join(file.parts)}"
        for folder in (f"{WEB_FOLDER}/", f"{WEB_FOLDER}/fonts{slash}..{slash}")
        for file in private_files
    ]

    assert fetch_statuses(aqt, paths) == dict.fromkeys(paths, 404)


def test_anki_serves_every_file_of_the_build(aqt: ModuleType) -> None:
    paths = [
        f"{WEB_FOLDER}/{file.relative_to(EDITOR_BUILD).as_posix()}"
        for file in EDITOR_BUILD.rglob("*")
        if file.is_file()
    ]

    assert f"{WEB_FOLDER}/index.html" in paths
    assert fetch_statuses(aqt, paths) == dict.fromkeys(paths, 200)
