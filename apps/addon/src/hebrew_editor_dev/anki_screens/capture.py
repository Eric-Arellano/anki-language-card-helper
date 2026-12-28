"""The add-on `just anki-screens` installs in its scratch Anki. It steps through the
windows the site shows, saves a picture of each, and quits. It runs in Anki's own Python, so it
imports nothing of ours."""

import os
from collections.abc import Callable
from pathlib import Path

from anki.collection import DeckIdLimit, ExportAnkiPackageOptions
from aqt import gui_hooks, mw
from aqt.addons import installAddonPackages
from aqt.customstudy import CustomStudy
from aqt.deckoptions import display_options_for_deck_id
from aqt.import_export.exporting import ExportDialog
from aqt.import_export.import_dialog import AnkiPackageArgs, ImportDialog
from aqt.qt import QApplication, QMessageBox, QRect, QTimer, QWidget
from aqt.theme import Theme

OUT = Path(os.environ["CAPTURE_OUT"])
LOG = Path(os.environ["CAPTURE_LOG"])
# The crops below are in this window's logical pixels, so they hold on any screen.
WINDOW_SIZE = (820, 600)
# Long enough for a webview to finish drawing on a busy Mac.
STEP_MS = 3000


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


def save_install_question() -> None:
    question = QApplication.activeModalWidget()
    if not isinstance(question, QMessageBox):
        raise TypeError(f"Anki is showing {question!r}, not its question")
    save(question, "get-started/install-question", question.rect())
    no = question.button(QMessageBox.StandardButton.No)
    assert no
    no.click()


def steps() -> list[Callable[[], None]]:
    assert mw.col
    hebrew = mw.col.decks.id_for_name("Hebrew")
    writing = mw.col.decks.id_for_name("Hebrew::Writing")
    assert hebrew and writing

    def review_writing() -> None:
        mw.col.decks.select(writing)
        mw.moveToState("review")

    def type_answer() -> None:
        assert mw.reviewer.card
        # The answer below is כלב's, so a change to the samples' order must not slip another word
        # under it.
        word = mw.reviewer.card.note()["Word"]
        if word != "כלב":
            raise ValueError(f"the first Writing card is {word}, not כלב")
        mw.reviewer.web.eval("document.getElementById('typeans').value = 'כלב טוב';")

    def ask_to_install() -> None:
        # Anki waits here for an answer, so the picture is taken from a timer. The answer is no, so
        # Anki never looks for the file.
        QTimer.singleShot(STEP_MS, save_install_question)
        installAddonPackages(mw.addonManager, ["hebrew-card-helper.ankiaddon"], mw, warn=True)

    def open_custom_study() -> None:
        mw.col.decks.select(hebrew)
        mw.moveToState("overview")
        CustomStudy.fetch_data_and_show(mw)

    def save_custom_study() -> None:
        dialog = window_titled("Custom Study")
        save(dialog, "studying/custom-study", QRect(0, 0, dialog.width(), 240))
        dialog.close()

    def open_export() -> None:
        # As `/he/sharing/` says to fill it in.
        dialog = ExportDialog(mw, did=hebrew)
        dialog.frm.includeSched.setChecked(False)
        dialog.frm.includeMedia.setChecked(True)
        dialog.frm.include_deck_configs.setChecked(True)

    def save_export() -> None:
        dialog = window_titled("Export")
        save(dialog, "sharing/export", dialog.rect())
        dialog.close()

    def open_import() -> None:
        package = Path(mw.pm.base) / "Hebrew.apkg"
        options = ExportAnkiPackageOptions(with_deck_configs=True, with_media=True)
        mw.col.export_anki_package(
            out_path=str(package), options=options, limit=DeckIdLimit(hebrew)
        )
        ImportDialog(mw, AnkiPackageArgs(str(package)))

    def fill_in_import() -> None:
        # As `/he/sharing/` says to, with the fold open that hides “Update notes”.
        dialog = window_titled("Import")
        assert isinstance(dialog, ImportDialog) and dialog.web
        dialog.web.eval(
            "document.querySelector('details').open = true;"
            "document.querySelectorAll('input[type=checkbox]')[1].click();"
        )

    def save_import() -> None:
        dialog = window_titled("Import")
        save(dialog, "sharing/import", QRect(0, 0, dialog.width(), 400))
        dialog.close()

    def quit_anki() -> None:
        say("done")
        mw.unloadProfileAndExit()

    return [
        lambda: mw.moveToState("deckBrowser"),
        # Only the bar, since a new learner's list of decks is empty.
        lambda: save(mw, "get-started/top-bar", QRect(140, 0, 540, 40)),
        lambda: save(mw, "studying/deck-list", QRect(140, 0, 540, 215)),
        review_writing,
        type_answer,
        # What pressing Enter in the box does: check the typed answer, and show the back.
        lambda: mw.reviewer._getTypedAnswer(),
        lambda: save(mw, "studying/writing-answer", QRect(185, 50, 450, 400)),
        lambda: save(mw, "studying/answer-buttons", QRect(197, 544, 420, 55)),
        lambda: display_options_for_deck_id(hebrew),
        lambda: save(
            window_titled("Options for"), "studying/new-cards-per-day", QRect(35, 0, 730, 365)
        ),
        open_custom_study,
        save_custom_study,
        open_export,
        save_export,
        open_import,
        fill_in_import,
        save_import,
        ask_to_install,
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
    mw.set_theme(Theme.LIGHT)
    mw.resize(*WINDOW_SIZE)
    run(steps())


gui_hooks.profile_did_open.append(on_profile_open)
