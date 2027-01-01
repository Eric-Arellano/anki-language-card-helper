"""What Anki's web server gives a script on a card, which runs in Anki's main window."""

import json
import os
import shutil
from collections.abc import Iterator
from pathlib import Path
from types import ModuleType

import pytest

from hebrew_editor.addon_files import WEB_FOLDER
from hebrew_editor.claude.key import KEY_FILENAME, save_key
from hebrew_editor_dev.dev_anki.data_folder import ADDON_FOLDER
from hebrew_editor_dev.paths import EDITOR_BUILD
from hebrew_editor_dev.testing.editor_window import evaluate_in, private_folder, wait_until

# Windows takes a backslash too.
SLASHES = ["%2f", "%5c"]


def fetch_statuses(aqt: ModuleType, paths: list[str]) -> dict[str, int]:
    """The status a card's script gets for each of these paths in the add-ons folder."""
    page = aqt.mw.web
    # Anki's deck list, which would drop these requests as it loads.
    wait_until(lambda: evaluate_in(page, "document.querySelector('.deck') !== null"))
    evaluate_in(
        page,
        f"""
        window.statuses = undefined;
        Promise.all({json.dumps(paths)}.map(async (path) =>
          [path, (await fetch('/_addons/' + path)).status]
        )).then((entries) => (window.statuses = Object.fromEntries(entries)));
        0
        """,
    )
    wait_until(lambda: evaluate_in(page, "window.statuses !== undefined"))
    return evaluate_in(page, "window.statuses")


def path_out_of(web: Path, file: Path, slash: str) -> str:
    """How a card's script would ask for `file` through an add-on's `web` folder."""
    way_out = Path(os.path.relpath(file, web)).parts
    return f"{web.parent.name}/{web.name}/{slash.join(way_out)}"


@pytest.fixture
def private_files(aqt: ModuleType) -> Iterator[list[Path]]:
    """A Claude key and a word in progress."""
    folder = private_folder(aqt)
    save_key(folder, "sk-ant-dummy")
    draft = folder / "drafts" / "dummy.json"
    draft.parent.mkdir(exist_ok=True)
    draft.write_text("{}", encoding="utf-8")
    yield [folder / KEY_FILENAME, draft]
    shutil.rmtree(folder)


@pytest.fixture
def careless_web_folder(aqt: ModuleType) -> Iterator[Path]:
    """The `web` folder of another add-on, whose export matches `..`."""
    addons = aqt.mw.addonManager
    web = Path(addons.addonsFolder("careless")) / "web"
    web.mkdir(parents=True)
    addons.setWebExports("careless", "web/.*")
    yield web
    addons.setWebExports("careless", "")
    shutil.rmtree(web.parent)


@pytest.mark.parametrize("slash", SLASHES)
def test_a_card_cannot_read_the_key_or_the_word_in_progress_through_another_addon(
    aqt: ModuleType, private_files: list[Path], careless_web_folder: Path, slash: str
) -> None:
    paths = [path_out_of(careless_web_folder, file, slash) for file in private_files]

    assert 200 not in fetch_statuses(aqt, paths).values()


def test_a_card_can_read_the_rest_of_the_addons_folder_through_another_addon(
    aqt: ModuleType, careless_web_folder: Path
) -> None:
    # Otherwise the test above could pass because its paths are wrong.
    note_type = Path(aqt.mw.addonManager.addonsFolder(ADDON_FOLDER)) / "note-type.json"
    path = path_out_of(careless_web_folder, note_type, "%2f")

    assert fetch_statuses(aqt, [path]) == {path: 200}


@pytest.mark.parametrize("slash", SLASHES)
def test_a_card_reads_only_the_build_through_our_addon(aqt: ModuleType, slash: str) -> None:
    paths = [
        f"{ADDON_FOLDER}/{folder}..{slash}note-type.json"
        for folder in (f"{WEB_FOLDER}/", f"{WEB_FOLDER}/fonts{slash}..{slash}")
    ]

    assert fetch_statuses(aqt, paths) == dict.fromkeys(paths, 404)


def test_anki_serves_every_file_of_the_build(aqt: ModuleType) -> None:
    paths = [
        f"{ADDON_FOLDER}/{WEB_FOLDER}/{file.relative_to(EDITOR_BUILD).as_posix()}"
        for file in EDITOR_BUILD.rglob("*")
        if file.is_file()
    ]

    assert f"{ADDON_FOLDER}/{WEB_FOLDER}/index.html" in paths
    assert fetch_statuses(aqt, paths) == dict.fromkeys(paths, 200)
