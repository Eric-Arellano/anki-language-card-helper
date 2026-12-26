"""The dialog that sets, replaces or removes the learner's Claude key. The key is typed here rather
than in the page, so nothing the page can call reads or writes it."""

from collections.abc import Callable
from concurrent.futures import Future
from dataclasses import dataclass
from pathlib import Path

import aqt
from aqt import colors
from aqt.qt import (
    QDialog,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QProgressBar,
    QPushButton,
    Qt,
    QVBoxLayout,
    qconnect,
)
from aqt.theme import theme_manager

from ..claude_key import (
    KeyCheck,
    KeyCheckFailure,
    check_key,
    parse_key,
    read_key,
    remove_key,
    save_key,
)
from ..learner_site import CLAUDE_PAGE_URL
from .background import run_in_background

# Also the label of the Tools menu item that opens the dialog, which `ClaudeStatus.svelte` names. It
# says whose Claude this is, since the menu holds Anki's own items and other add-ons'.
KEY_DIALOG_TITLE = "Set up Claude for Hebrew card helper"
# What Anki files the dialog under among its open windows, so it keeps to one.
KEY_DIALOG_NAME = "hebrewCardHelperClaudeKey"
WIDTH = 460


@dataclass(frozen=True)
class ThemedColor:
    """A color for each of Anki's themes."""

    light: str
    dark: str


DEFAULT_COLOR = ThemedColor(light=colors.FG["light"], dark=colors.FG["dark"])
# Anki's own green is too pale to read on its light background.
GREEN = ThemedColor(light="#15803d", dark="#4ade80")
RED = ThemedColor(light="#b91c1c", dark="#f87171")

SETUP_HELP = f"""
<p>Claude is optional. Claude can suggest hints and check each word you add. You pay Anthropic, the
company that makes Claude, a little for each click.</p>
<p>To turn Claude on, you need a key, which is like a password.
<a href="{CLAUDE_PAGE_URL}">See how to get a key</a>. Then paste the key below, and click
“Save key”.</p>
"""
REPLACE_KEY_HELP = f"""
To switch keys, <a href="{CLAUDE_PAGE_URL}">create a new key</a>, then paste the new key below.
"""
NOT_A_KEY_MESSAGE = "What you pasted isn't a key. Copy the whole key, then paste the key again."
PASTED_KEY_FAILURES: dict[KeyCheckFailure, str] = {
    "refused": (
        "Anthropic didn't accept the key you pasted. Copy the whole key and paste the key again, "
        "or create a new key."
    ),
    "unreachable": (
        "Anthropic didn't answer, so Anki couldn't check the key you pasted. Make sure you're "
        "online, then click “Save key” again."
    ),
    "unclear": (
        "Anthropic couldn't check the key you pasted. Wait a minute, then click “Save key” again."
    ),
}


@dataclass(frozen=True)
class Status:
    text: str
    color: ThemedColor


# Only a refusal says anything is wrong with the key.
SAVED_KEY_STATUSES: dict[KeyCheck, Status] = {
    "accepted": Status("✓ Your key works.", GREEN),
    "refused": Status("Your key doesn't work anymore.", RED),
    "unreachable": Status(
        "Your key is saved, but Anthropic didn't answer when Anki checked the key. Make sure "
        "you're online.",
        DEFAULT_COLOR,
    ),
    "unclear": Status(
        "Your key is saved, but Anthropic couldn't check the key just now.", DEFAULT_COLOR
    ),
}


class KeyDialog(QDialog):
    # Anki closes the dialog with the profile, without asking.
    silentlyClose = True

    def __init__(self, private_folder: Path, on_key_change: Callable[[], None]) -> None:
        """`on_key_change` is called each time a key is saved or removed."""
        super().__init__(aqt.mw)
        self._private_folder = private_folder
        self._on_key_change = on_key_change
        self._is_open = True
        self.setAttribute(Qt.WidgetAttribute.WA_DeleteOnClose)
        self.setWindowTitle(KEY_DIALOG_TITLE)
        self.setMinimumWidth(WIDTH)

        self.setup_help = _wrapped_label(SETUP_HELP)
        self.saved_key_status = _wrapped_label("Checking your key…")
        self.replace_key_help = _wrapped_label(REPLACE_KEY_HELP)
        self.key_input = QLineEdit()
        self.key_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.key_input.setPlaceholderText("Paste your key")
        self.key_input.setAccessibleName("Claude key")
        # What came of the last click, unless `saved_key_status` says it.
        self.feedback = _wrapped_label()
        self.feedback.hide()
        # Its movement says Anki hasn't frozen, however slow Anthropic is.
        self.checking_bar = QProgressBar()
        self.checking_bar.setRange(0, 0)
        self.checking_bar.setTextVisible(False)
        self.checking_bar.hide()

        layout = QVBoxLayout(self)
        for widget in (
            self.setup_help,
            self.saved_key_status,
            self.replace_key_help,
            self.key_input,
            self.feedback,
            self.checking_bar,
        ):
            layout.addWidget(widget)
        # Takes any spare height, which the labels would otherwise share out between them.
        layout.addStretch()
        layout.addLayout(self._make_buttons())

        self._show_whether_key_is_saved()
        self._check_saved_key()
        self.key_input.setFocus()
        self.show()

    def _make_buttons(self) -> QHBoxLayout:
        self.save_button = QPushButton("Save key")
        self.save_button.setDefault(True)
        self.save_button.setEnabled(False)
        qconnect(
            self.key_input.textChanged,
            lambda text: self.save_button.setEnabled(bool(text.strip())),
        )
        self.remove_button = QPushButton("Remove key")
        close_button = QPushButton("Close")
        # Otherwise Enter in the input could press whichever was focused last.
        self.remove_button.setAutoDefault(False)
        close_button.setAutoDefault(False)
        qconnect(self.save_button.clicked, self._check_then_save)
        qconnect(self.remove_button.clicked, self._remove)
        qconnect(close_button.clicked, self.reject)

        buttons = QHBoxLayout()
        buttons.addWidget(self.remove_button)
        buttons.addStretch()
        buttons.addWidget(close_button)
        buttons.addWidget(self.save_button)
        return buttons

    # Every way of closing the dialog comes through here.
    def done(self, a0: int) -> None:
        self._is_open = False
        aqt.dialogs.markClosed(KEY_DIALOG_NAME)
        super().done(a0)

    def _show_whether_key_is_saved(self) -> None:
        is_saved = read_key(self._private_folder) is not None
        self.setup_help.setVisible(not is_saved)
        for widget in (self.saved_key_status, self.replace_key_help, self.remove_button):
            widget.setVisible(is_saved)

    def _check_saved_key(self) -> None:
        """Ask again, because the key may have been deleted in the Console since."""
        key = read_key(self._private_folder)
        if key is None:
            return

        def show_status(checked: Future[KeyCheck]) -> None:
            # The learner may have closed the dialog, or replaced or removed the key, meanwhile.
            if self._is_open and read_key(self._private_folder) == key:
                self._show_saved_key_status(SAVED_KEY_STATUSES[checked.result()])

        run_in_background(lambda: check_key(key), show_status)

    def _show_saved_key_status(self, status: Status) -> None:
        _set_text(self.saved_key_status, status.text, status.color)
        self.adjustSize()

    def _give_feedback(self, text: str, color: ThemedColor = DEFAULT_COLOR) -> None:
        _set_text(self.feedback, text, color)
        self.feedback.show()
        self.adjustSize()

    def _check_then_save(self) -> None:
        key = parse_key(self.key_input.text())
        if key is None:
            self._give_feedback(NOT_A_KEY_MESSAGE, RED)
            return
        self._set_checking(True)
        self._give_feedback("Checking the key you pasted…")
        run_in_background(
            lambda: check_key(key), lambda checked: self._save_if_accepted(key, checked)
        )

    def _save_if_accepted(self, key: str, checked: Future[KeyCheck]) -> None:
        # Closing the dialog cancels, and Qt has deleted its widgets by now.
        if not self._is_open:
            return
        self._set_checking(False)
        # Disabling the input took its focus.
        self.key_input.setFocus()
        check = checked.result()
        if check != "accepted":
            self._give_feedback(PASTED_KEY_FAILURES[check], RED)
            return
        replaces_another = read_key(self._private_folder) not in (None, key)
        save_key(self._private_folder, key)
        self.key_input.clear()
        self._show_whether_key_is_saved()
        self.feedback.hide()
        self._show_saved_key_status(Status("✓ Your key worked, so Claude is on.", GREEN))
        if replaces_another:
            self._give_feedback("You can now delete your old key in the Claude Console.")
        self._on_key_change()

    def _remove(self) -> None:
        remove_key(self._private_folder)
        self._show_whether_key_is_saved()
        self._give_feedback(
            "Claude is off. If you won't use your key again, delete the key in the Claude Console."
        )
        self._on_key_change()

    def _set_checking(self, checking: bool) -> None:
        self.key_input.setEnabled(not checking)
        self.save_button.setEnabled(not checking)
        self.remove_button.setEnabled(not checking)
        self.checking_bar.setVisible(checking)


def _wrapped_label(text: str = "") -> QLabel:
    label = QLabel(text)
    label.setWordWrap(True)
    label.setOpenExternalLinks(True)
    return label


def _set_text(label: QLabel, text: str, color: ThemedColor) -> None:
    label.setText(text)
    label.setStyleSheet(f"color: {color.dark if theme_manager.night_mode else color.light}")
