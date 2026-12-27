"""The add-on inside Anki desktop, headless, installed as a learner's Anki holds it."""

import os
import shutil
import sys
import threading
from collections.abc import Callable, Iterator
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor_dev.dev_anki.data_folder import addon_path, make_data_folder
from hebrew_editor_dev.install import install_addon
from hebrew_editor_dev.sandbox.collection import sample_collection
from hebrew_editor_dev.testing.editor_window import (
    TIMEOUT_SECONDS,
    HoldBack,
    has_rendered,
    installed,
    open_from_tools_menu,
    private_folder,
    wait_until,
)


@pytest.fixture(scope="session")
def downloads(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """The folder that stands in for the real Downloads, which no test may read."""
    return tmp_path_factory.mktemp("downloads")


@pytest.fixture(scope="session")
def aqt(
    tmp_path_factory: pytest.TempPathFactory, dictionary_index: Path, downloads: Path
) -> Iterator[ModuleType]:
    """Anki, running on a data folder that holds the samples and the add-on. Every test here
    shares it, because a process can start Anki only once."""
    # Set before the import, because `aqt` and Qt read them as they load. Without the key, this
    # would hand its launch to my real Anki.
    assert "aqt" not in sys.modules, "another test imported aqt first"
    os.environ["QT_QPA_PLATFORM"] = "offscreen"
    # The offscreen window has no GPU surface, and Chromium fills the log with failures to get one.
    os.environ["QTWEBENGINE_CHROMIUM_FLAGS"] = "--disable-gpu"
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-test-{os.getpid()}"
    import aqt

    base = tmp_path_factory.mktemp("anki") / "base"
    sample_collection(make_data_folder(base)).close()
    install_addon(addon_path(base), dictionary_index=dictionary_index)
    # Held here, since Qt stops when Python drops the app.
    app = aqt._run(["anki", "-b", str(base)], exec=False)
    assert app is not None
    wait_until(lambda: aqt.mw.state == "deckBrowser")
    installed("gui.window").downloads_folder = lambda: downloads
    yield aqt
    from aqt import webview
    from aqt.qt import sip

    # Python can crash as it exits if any of Anki's web pages is still alive.
    aqt.mw.unloadProfileAndExit()
    wait_until(lambda: sip.isdeleted(aqt.mw))
    # As Python exits, PyQt walks its table of Qt objects and destroys each. If that runs any of
    # Anki's Python, the table can grow, and PyQt walks on through freed memory and can crash. So
    # detach what would run: Anki hears of a language change when its translator goes, and of each
    # request a closed page left behind.
    app.removeTranslator(aqt._qtrans)
    for profile in (webview._profile_with_api_access, webview._profile_without_api_access):
        if profile is not None:
            profile.setUrlRequestInterceptor(None)


@pytest.fixture
def window(aqt: ModuleType) -> Iterator[Any]:
    """The editor's window, once its page has read the collection, with no word in progress."""
    # The last test may have left one.
    shutil.rmtree(private_folder(aqt), ignore_errors=True)
    window = open_from_tools_menu(aqt)
    wait_until(lambda: has_rendered(window))
    yield window
    aqt.dialogs.closeAll(lambda: None)


@pytest.fixture
def hold_back(monkeypatch: pytest.MonkeyPatch) -> Iterator[HoldBack]:
    may_answer = threading.Event()

    def hold_back(module: str, function: str, answer: object) -> Callable[[], None]:
        asked = threading.Event()

        def answer_slowly(*_: object) -> object:
            asked.set()
            may_answer.wait(TIMEOUT_SECONDS)
            return answer

        def release() -> None:
            # Otherwise a test could pass without the add-on ever asking.
            wait_until(asked.is_set)
            may_answer.set()

        monkeypatch.setattr(installed(module), function, answer_slowly)
        return release

    yield hold_back
    # A test that failed first would leave a thread waiting.
    may_answer.set()
