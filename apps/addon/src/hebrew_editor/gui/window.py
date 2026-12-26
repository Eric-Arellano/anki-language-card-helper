"""The Anki window the editor runs in.

*Rejected: a browser tab served by the add-on, because it needs a port that any site can reach, and
leaves the learner's browser untested.*
"""

import json
from collections import deque
from collections.abc import Callable
from pathlib import Path

import aqt
from anki.collection import OpChanges
from aqt.operations import on_op_finished
from aqt.qt import (
    QCloseEvent,
    QMainWindow,
    QStandardPaths,
    Qt,
    QTimer,
    QUrl,
    QWebEnginePage,
    QWebEngineSettings,
    qconnect,
)
from aqt.utils import restoreGeom, saveGeom, show_warning
from aqt.webview import AnkiWebPage, AnkiWebView, AnkiWebViewKind

from .. import bridge
from ..addon_files import WEB_FOLDER, AddonFiles, private_folder_in
from ..claude_key import claude_access
from .background import run_in_background

TITLE = "Hebrew card helper"
# What Anki files the window under: among its open windows, and for the size and place it saves.
WINDOW_KEY = "hebrewCardHelper"
DEFAULT_SIZE = (960, 900)
ADDON = Path(__file__).parents[1]
# How often Anki's own timers check whether it is still busy.
BUSY_RETRY_MS = 100
CRASH_MESSAGE = (
    "The card helper stopped working, so its window closed. To carry on where you left off, choose "
    f"“Tools › {TITLE}”."
)


# `just sandbox-anki-dev` replaces this with its dev server's URL. Nothing a learner runs or sets
# can.
def editor_url() -> QUrl:
    package = aqt.mw.addonManager.addonFromModule(__name__)
    # Another URL for each build, because Anki lets the page stay cached for an hour, and a cached
    # one asks for scripts that a new build deleted.
    build = (ADDON / WEB_FOLDER / "index.html").stat().st_mtime_ns
    return QUrl(f"{aqt.mw.serverURL()}_addons/{package}/{WEB_FOLDER}/index.html?build={build}")


# Asked of Qt, because a learner can move the folder, and Windows and Linux can name it in their
# language. The tests replace this, so none reads the real one.
def downloads_folder() -> Path:
    return Path(QStandardPaths.writableLocation(QStandardPaths.StandardLocation.DownloadLocation))


def addon_files() -> AddonFiles:
    return AddonFiles.in_folder(
        ADDON,
        private_folder=private_folder_in(Path(aqt.mw.pm.base)),
        downloads=downloads_folder(),
    )


def _tell_ankis_windows(changes: OpChanges) -> None:
    """Have Anki offer Undo and redraw what `changes` touched. An open Browser would otherwise save
    its old copy of the note over the new one."""
    on_op_finished(aqt.mw, changes, initiator=None)


def _is_anki_busy() -> bool:
    """Whether another thread may hold the collection, as in a sync. Using it then would freeze Anki
    until that thread is done."""
    # Exporting the collection closes it, and Anki opens it again a moment after its progress ends.
    return bool(aqt.mw.progress.busy()) or aqt.mw.col.db is None


class EditorPage(AnkiWebPage):
    """A page that loads the editor and nothing else, because whatever loads here can use the
    bridge. Anki's own check would also let its other pages in."""

    # The only URL that may load.
    editor_url: QUrl | None = None

    def acceptNavigationRequest(
        self, url: QUrl, navType: QWebEnginePage.NavigationType, isMainFrame: bool
    ) -> bool:
        # The editor's links each ask for a new tab, which Anki opens in the browser instead.
        return isMainFrame and url == self.editor_url


class EditorWebView(AnkiWebView):
    def __init__(self, parent: QMainWindow, *, on_crash: Callable[[], None]) -> None:
        super().__init__(parent)
        self._on_crash = on_crash
        page = EditorPage(self._onBridgeCmd, AnkiWebViewKind.DEFAULT, self)
        self._page = page
        self.setPage(page)
        qconnect(page.renderProcessTerminated, self._on_process_end)
        # The editor is dark in either of Anki's themes, so opening it shouldn't flash white.
        page.setBackgroundColor(Qt.GlobalColor.black)
        # Without this, Copy details waits forever for a permission that Anki never grants.
        settings = page.settings()
        assert settings is not None
        settings.setAttribute(QWebEngineSettings.WebAttribute.JavascriptCanAccessClipboard, True)
        self._is_answering = True
        self._unanswered: deque[str] = deque()
        self._busy_retry = QTimer(self)
        self._busy_retry.setSingleShot(True)
        qconnect(self._busy_retry.timeout, self._answer_unless_busy)
        # Only this view's page reaches this. Anki's hook for bridge messages hears every page.
        self.set_bridge_command(self._take_message, context=self)

    def _on_process_end(self, *_: object) -> None:
        # Closing the window ends the process too.
        if self._is_answering:
            self._on_crash()

    def _take_message(self, message: str) -> None:
        # The page may run a moment after its window closes, and what it asks then would reach a
        # collection already closed, or the next profile's.
        if not self._is_answering:
            return
        self._unanswered.append(message)
        self._answer_unless_busy()

    def _answer_unless_busy(self) -> None:
        """Answer every message in the order it came, once Anki isn't busy. Even one that needs no
        collection waits its turn, so an older draft never replaces a newer one."""
        while self._unanswered:
            if _is_anki_busy():
                self._busy_retry.start(BUSY_RETRY_MS)
                return
            self._answer(self._unanswered.popleft())

    def _answer(self, message: str) -> None:
        bridge.answer_message(
            aqt.mw.col,
            addon_files(),
            message,
            run_in_background=run_in_background,
            run_script=self._run_script,
            on_change=_tell_ankis_windows,
        )

    def tell_claude_access(self) -> None:
        """Say whether there is a key now, to `watchClaudeAccess` in
        `apps/editor/src/lib/api/claude.ts`."""
        detail = json.dumps({"detail": claude_access(addon_files().private_folder)})
        self._run_script(f"dispatchEvent(new CustomEvent('claudeaccess', {detail}))")

    def _run_script(self, script: str) -> None:
        # An answer a thread was slow to find can come once the page is gone.
        if not self._is_answering:
            return
        page = self.page()
        assert page is not None
        # Not Anki's `eval`, which waits for a message only Anki's own pages send.
        page.runJavaScript(script)

    def stop_answering(self) -> None:
        self._is_answering = False
        self._unanswered.clear()

    def load_editor(self) -> None:
        """Load the editor, unless the page already holds the installed build of it."""
        url = editor_url()
        if url == self._page.editor_url:
            return
        self._page.editor_url = url
        self.load_url(url)

    def load_url(self, url: QUrl) -> None:
        super().load_url(url)
        # Anki discards drops unless told otherwise, and forgets it was told on each load.
        self.allow_drops = True

    def onEsc(self) -> None:
        """Do nothing, where Anki would close the window in the middle of a word."""


class EditorWindow(QMainWindow):
    """Closing this only hides it, so opening it again brings back the word in progress. Anki
    destroys it, through `closeWithCallback`, before it closes the collection."""

    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle(TITLE)
        self.web = EditorWebView(self, on_crash=self._close_after_crash)
        self.setCentralWidget(self.web)
        restoreGeom(self, WINDOW_KEY, default_size=DEFAULT_SIZE)
        self.web.load_editor()
        self.show()
        self.web.setFocus()

    # Anki calls this when asked to open the window and it already exists.
    def reopen(self) -> None:
        # `just install-addon` may have replaced the editor since.
        self.web.load_editor()
        self.show()
        self.activateWindow()
        self.raise_()

    # A page loaded again after its process ends never gets Qt's bridge back, so only a new window
    # works. *Rejected: opening one here, because a page that crashes as it loads would do so
    # forever.*
    def _close_after_crash(self) -> None:
        was_visible = self.isVisible()
        self.closeWithCallback(lambda: None)
        # A learner who had closed the window has nothing to be told: opening it just works.
        if was_visible:
            show_warning(CRASH_MESSAGE, parent=aqt.mw, title=TITLE)

    # Accepts the event, since refusing it would stop macOS from quitting Anki or logging out.
    def closeEvent(self, a0: QCloseEvent | None) -> None:
        saveGeom(self, WINDOW_KEY)
        super().closeEvent(a0)

    def closeWithCallback(self, onsuccess: Callable[[], None]) -> None:
        self.close()
        self.web.stop_answering()
        self.web.cleanup()
        self.deleteLater()
        aqt.dialogs.markClosed(WINDOW_KEY)
        onsuccess()
