"""The add-on `just anki-screens` installs in its scratch Anki. It imports the starter deck, steps
through the windows the site shows, saves a picture of each, and quits. It runs in Anki's own
Python, so it imports nothing of ours."""

import os
from collections.abc import Callable
from pathlib import Path

from anki.collection import ImportAnkiPackageOptions, ImportAnkiPackageRequest
from aqt import gui_hooks, mw
from aqt.deckoptions import display_options_for_deck_id
from aqt.qt import QApplication, QRect, QTimer, QWidget
from aqt.theme import Theme

OUT = Path(os.environ["CAPTURE_OUT"])
LOG = Path(os.environ["CAPTURE_LOG"])
# The crops below are in this window's logical pixels, so they hold on any screen.
WINDOW_SIZE = (820, 600)
# Long enough for a webview to finish drawing on a busy Mac.
STEP_MS = 3000
KEY_DIALOG_TITLE = "Set up Claude for Hebrew card helper"


def say(line: str) -> None:
    with LOG.open("a", encoding="utf-8") as log:
        log.write(line + "\n")


def save(widget: QWidget, name: str, crop: QRect) -> None:
    path = OUT / f"{name}.png"
    if not widget.grab(crop).save(str(path)):
        raise OSError(f"couldn't write {path}")
    say(f"wrote {path}")


def window_titled(start: str) -> QWidget:
    return next(
        widget
        for widget in QApplication.topLevelWidgets()
        if widget.isVisible() and widget.windowTitle().startswith(start)
    )


def steps() -> list[Callable[[], None]]:
    assert mw.col
    hebrew = mw.col.decks.id_for_name("Hebrew")
    production = mw.col.decks.id_for_name("Hebrew::Production")
    assert hebrew and production

    def review_production() -> None:
        mw.col.decks.select(production)
        mw.moveToState("review")

    def type_answer() -> None:
        assert mw.reviewer.card
        # The answer below is כלב's, so a change to the starter deck's order must not slip another
        # word under it.
        word = mw.reviewer.card.note()["Word"]
        if word != "כלב":
            raise ValueError(f"the first Production card is {word}, not כלב")
        mw.reviewer.web.eval("document.getElementById('typeans').value = 'כלב טוב';")

    # As a learner opens it, since this can't import the add-on.
    def open_key_dialog() -> None:
        next(
            action for action in mw.form.menuTools.actions() if action.text() == KEY_DIALOG_TITLE
        ).trigger()

    def save_key_dialog() -> None:
        dialog = window_titled(KEY_DIALOG_TITLE)
        save(dialog, "claude/key-dialog", dialog.rect())
        dialog.close()

    def quit_anki() -> None:
        say("done")
        mw.unloadProfileAndExit()

    return [
        lambda: mw.moveToState("deckBrowser"),
        lambda: save(mw, "studying/deck-list", QRect(140, 0, 540, 215)),
        review_production,
        type_answer,
        # What pressing Enter in the box does: check the typed answer, and show the back.
        lambda: mw.reviewer._getTypedAnswer(),
        lambda: save(mw, "studying/production-answer", QRect(185, 50, 450, 400)),
        lambda: save(mw, "studying/answer-buttons", QRect(197, 544, 420, 55)),
        open_key_dialog,
        save_key_dialog,
        lambda: display_options_for_deck_id(hebrew),
        lambda: save(
            window_titled("Options for"), "studying/new-cards-per-day", QRect(35, 0, 730, 365)
        ),
        quit_anki,
    ]


def run(remaining: list[Callable[[], None]]) -> None:
    if not remaining:
        return

    def step() -> None:
        try:
            remaining[0]()
        except Exception as error:
            say(f"failed: {error!r}")
            mw.unloadProfileAndExit()
            return
        run(remaining[1:])

    QTimer.singleShot(STEP_MS, step)


def on_profile_open() -> None:
    assert mw.col
    mw.set_theme(Theme.LIGHT)
    mw.col.import_anki_package(
        ImportAnkiPackageRequest(
            package_path=os.environ["CAPTURE_DECK"],
            # With its presets, as a learner imports it, so the options show the deck's own.
            options=ImportAnkiPackageOptions(with_deck_configs=True),
        )
    )
    mw.resize(*WINDOW_SIZE)
    run(steps())


gui_hooks.profile_did_open.append(on_profile_open)
