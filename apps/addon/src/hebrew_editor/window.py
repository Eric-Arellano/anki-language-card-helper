"""The Anki window the editor runs in, and what the add-on puts in Anki's Tools menu and top bar.

*Rejected: a browser tab served by the add-on, because it needs a port that any site can reach, and
leaves the learner's browser untested.*
"""

import json
from collections.abc import Callable
from pathlib import Path

import aqt
from anki.collection import OpChanges
from aqt import gui_hooks
from aqt.operations import on_op_finished
from aqt.qt import (
    QAction,
    QCloseEvent,
    QMainWindow,
    QMenu,
    QStandardPaths,
    Qt,
    QTimer,
    QUrl,
    QWebEnginePage,
    QWebEngineSettings,
    qconnect,
)
from aqt.toolbar import Toolbar
from aqt.utils import restoreGeom, saveGeom, tr
from aqt.webview import AnkiWebPage, AnkiWebView, AnkiWebViewKind

from . import bridge
from .api import AddonFiles
from .background import run_in_background
from .claude_key import claude_access
from .dictionary import INDEX_FILENAME
from .key_dialog import KEY_DIALOG_NAME, KEY_DIALOG_TITLE, KeyDialog

TITLE = "Hebrew card helper"
# What Anki files the window under: among its open windows, and for the size and place it saves.
WINDOW_KEY = "hebrewCardHelper"
DEFAULT_SIZE = (960, 900)
WEB = Path(__file__).parent / "web"
# The one folder an update of the add-on keeps.
USER_FILES = Path(__file__).parent / "user_files"
DICTIONARY_INDEX = Path(__file__).parent / INDEX_FILENAME


def add_to_anki() -> None:
    addons = aqt.mw.addonManager
    # The built editor. Anki serves it to any page that asks, so it must hold nothing private.
    addons.setWebExports(__name__, r"web/.*")
    # Anki then keeps to one window, and closes it before it closes the profile's collection.
    aqt.dialogs.register_dialog(WINDOW_KEY, EditorWindow)
    aqt.dialogs.register_dialog(
        KEY_DIALOG_NAME, lambda: KeyDialog(USER_FILES, _tell_page_claude_access)
    )
    gui_hooks.webview_will_show_context_menu.append(_add_paste)

    _add_to_tools_menu(TITLE, _open_window)
    _add_to_tools_menu(KEY_DIALOG_TITLE, _open_key_dialog)
    gui_hooks.top_toolbar_did_init_links.append(_add_top_bar_link)


def _add_to_tools_menu(label: str, on_choose: Callable[[], None]) -> None:
    action = QAction(label, aqt.mw)
    # Qt also says whether the item is checked, which none is.
    qconnect(action.triggered, lambda _checked: on_choose())
    aqt.mw.form.menuTools.addAction(action)


def _open_window() -> None:
    aqt.dialogs.open(WINDOW_KEY)


def _open_key_dialog() -> None:
    aqt.dialogs.open(KEY_DIALOG_NAME)


# The page asks for Claude's access only as it loads, and closing its window doesn't unload it.
def _tell_page_claude_access() -> None:
    window = aqt.dialogs.getInstance(WINDOW_KEY)
    if window is not None:
        window.web.tell_claude_access()


# Anki calls this each time it draws the bar, with a new list.
def _add_top_bar_link(links: list[str], toolbar: Toolbar) -> None:
    links.append(toolbar.create_link(WINDOW_KEY, TITLE, _open_window))


def _add_paste(webview: AnkiWebView, menu: QMenu) -> None:
    # Anki calls this for each of its own pages too.
    if not isinstance(webview, EditorWebView):
        return
    action = menu.addAction(tr.editing_paste())
    assert action is not None
    qconnect(action.triggered, webview.onPaste)


# `just sandbox-anki-dev` replaces this with its dev server's URL. Nothing a learner runs or sets
# can.
def editor_url() -> QUrl:
    package = aqt.mw.addonManager.addonFromModule(__name__)
    # Another URL for each build, because Anki lets the page stay cached for an hour, and a cached
    # one asks for scripts that a new build deleted.
    build = (WEB / "index.html").stat().st_mtime_ns
    return QUrl(f"{aqt.mw.serverURL()}_addons/{package}/web/index.html?build={build}")


# Asked of Qt, because a learner can move the folder, and Windows and Linux can name it in their
# language. The tests replace this, so none reads the real one.
def downloads_folder() -> Path:
    return Path(QStandardPaths.writableLocation(QStandardPaths.StandardLocation.DownloadLocation))


def _tell_ankis_windows(changes: OpChanges) -> None:
    """Have Anki offer Undo and redraw what `changes` touched. An open Browser would otherwise save
    its old copy of the note over the new one."""
    # Once the page has its answer, because another add-on that fails here would otherwise turn a
    # note that was added into an error, and the learner would add it again.
    QTimer.singleShot(0, lambda: on_op_finished(aqt.mw, changes, initiator=None))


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
    def __init__(self, parent: QMainWindow) -> None:
        super().__init__(parent)
        page = EditorPage(self._onBridgeCmd, AnkiWebViewKind.DEFAULT, self)
        self._page = page
        self.setPage(page)
        # The editor is dark in either of Anki's themes, so opening it shouldn't flash white.
        page.setBackgroundColor(Qt.GlobalColor.black)
        # Without this, Copy details waits forever for a permission that Anki never grants.
        settings = page.settings()
        assert settings is not None
        settings.setAttribute(QWebEngineSettings.WebAttribute.JavascriptCanAccessClipboard, True)
        self._is_answering = True
        # Only this view's page reaches this. Anki's hook for bridge messages hears every page.
        self.set_bridge_command(self._answer, context=self)

    def _answer(self, message: str) -> None:
        # The page may run a moment after its window closes, and what it asks then would reach a
        # collection already closed, or the next profile's.
        if not self._is_answering:
            return
        bridge.answer_message(
            aqt.mw.col,
            AddonFiles(
                user_files=USER_FILES,
                dictionary_index=DICTIONARY_INDEX,
                downloads=downloads_folder(),
            ),
            message,
            run_in_background=run_in_background,
            run_script=self._run_script,
            on_change=_tell_ankis_windows,
        )

    def tell_claude_access(self) -> None:
        """Say whether there is a key now, to `watchClaudeAccess` in
        `apps/editor/src/lib/api/claude.ts`."""
        detail = json.dumps({"detail": claude_access(USER_FILES)})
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
        self.web = EditorWebView(self)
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
