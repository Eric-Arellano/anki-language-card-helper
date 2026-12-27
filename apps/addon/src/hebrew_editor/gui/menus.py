"""What the add-on adds to Anki: its window, the Tools menu item and top bar link that open it, and
“Paste” when the editor is right-clicked."""

import aqt
from aqt import gui_hooks
from aqt.qt import QAction, QMenu, qconnect
from aqt.toolbar import Toolbar
from aqt.utils import tr
from aqt.webview import AnkiWebView

from ..addon_files import WEB_FOLDER
from .window import TITLE, WINDOW_KEY, EditorWebView, EditorWindow

# The built editor, which Anki serves to any page that asks, even a card's own script. No name may
# start with a dot, because Anki matches this before it resolves `..`, so `web/..`
# would otherwise reach every add-on's files.
WEB_EXPORTS = rf"{WEB_FOLDER}/(?:[\w-][\w.-]*/)*[\w-][\w.-]*"


def add_to_anki() -> None:
    addons = aqt.mw.addonManager
    addons.setWebExports(__name__, WEB_EXPORTS)
    # Anki then keeps to one window, and closes it before it closes the profile's collection.
    aqt.dialogs.register_dialog(WINDOW_KEY, EditorWindow)
    gui_hooks.webview_will_show_context_menu.append(_add_paste)

    _add_to_tools_menu()
    gui_hooks.top_toolbar_did_init_links.append(_add_top_bar_link)


def _add_to_tools_menu() -> None:
    action = QAction(TITLE, aqt.mw)
    # Qt also says whether the item is checked, which it never is.
    qconnect(action.triggered, lambda _checked: _open_window())
    aqt.mw.form.menuTools.addAction(action)


def _open_window() -> None:
    aqt.dialogs.open(WINDOW_KEY)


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
