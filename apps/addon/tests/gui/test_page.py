import shutil
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

from hebrew_editor_dev.paths import MEDIA_FIXTURES, TONE
from hebrew_editor_dev.testing.editor_window import (
    FIRST_FIELD,
    ask_over_the_bridge,
    click,
    drop,
    evaluate,
    installed,
    kept_draft,
    type_into,
    type_word,
    typed_word,
    wait_until,
)


def test_the_bridge_answers_the_page(window: Any) -> None:
    reply = ask_over_the_bridge(window, "/api/claude/access")

    assert reply == {"status": 200, "headers": {}, "body": {"kind": "noKey"}}


def test_the_page_hears_that_a_background_answer_failed(
    window: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(_downloads: Path) -> object:
        raise OSError

    monkeypatch.setattr(installed("forvo"), "list_downloads", fail)

    reply = ask_over_the_bridge(window, "/api/forvo/downloads")

    assert reply["status"] == 500
    assert reply["body"]["details"].startswith("OSError at ")


@pytest.mark.parametrize(
    ("element", "address", "directive"),
    [
        ("img", "src", "img-src"),
        ("audio", "src", "media-src"),
        ("script", "src", "script-src-elem"),
        ("iframe", "src", "frame-src"),
        ("link", "href", "style-src-elem"),
    ],
)
def test_the_page_loads_nothing_from_another_site(
    window: Any, element: str, address: str, directive: str
) -> None:
    # A name that never resolves, so a page that did try would still reach nobody.
    evaluate(
        window,
        f"""
        window.refused = [];
        addEventListener('securitypolicyviolation', (event) =>
          refused.push(event.effectiveDirective));
        const loaded = document.createElement('{element}');
        loaded.rel = 'stylesheet';
        loaded.{address} = 'https://another-site.invalid/';
        document.body.append(loaded);
        0
        """,
    )

    wait_until(lambda: evaluate(window, "refused.length > 0"))
    assert evaluate(window, "refused") == [directive]


def test_a_word_is_added_then_saved_and_anki_hears_of_both(aqt: ModuleType, window: Any) -> None:
    from aqt.operations import OpChanges

    heard: list[OpChanges] = []

    def hear(changes: OpChanges, _initiator: object) -> None:
        heard.append(changes)

    aqt.gui_hooks.operation_did_execute.append(hear)
    type_word(window, "דג")
    click(window, "Other")
    type_into(window, "Hebrew word, with niqqud", "דָּג")
    type_into(window, "English meaning", "fish")
    wait_until(lambda: kept_draft(aqt))
    click(window, "Add")
    click(window, "Add to deck")
    wait_until(lambda: aqt.mw.col.find_notes("Word:דג"))
    wait_until(lambda: heard)

    [note_id] = aqt.mw.col.find_notes("Word:דג")
    assert aqt.mw.col.get_note(note_id)["Word pointed"] == "דָּג"
    assert "Add Note" in aqt.mw.form.actionUndo.text()
    wait_until(lambda: not kept_draft(aqt))

    heard.clear()
    type_into(window, "English meaning", "carp")
    click(window, "Save")
    click(window, "Save changes")
    wait_until(lambda: heard)
    assert "carp" in aqt.mw.col.get_note(note_id)["Meanings"]
    wait_until(lambda: not kept_draft(aqt))

    aqt.gui_hooks.operation_did_execute.remove(hear)
    aqt.mw.col.remove_notes([note_id])


def test_a_word_is_looked_up_in_wiktionary(window: Any) -> None:
    # Not one of the samples, which show their niqqud without a lookup.
    type_word(window, "ספר")

    wait_until(lambda: evaluate(window, "document.body.innerText.includes('סֵפֶר')"))


def test_a_forvo_download_attaches_itself_once_the_learner_comes_back(
    aqt: ModuleType, window: Any, downloads: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    forvo = installed("forvo")
    list_downloads = forvo.list_downloads
    listings: list[Any] = []

    def list_and_record(folder: Path) -> Any:
        listings.append(list_downloads(folder))
        return listings[-1]

    monkeypatch.setattr(forvo, "list_downloads", list_and_record)
    type_word(window, "דג")
    wait_until(lambda: listings)
    assert listings == [{"kind": "listed", "filenames": []}]

    # As going to the browser and back does.
    aqt.mw.activateWindow()
    recording = downloads / "pronunciation_he_דג.mp3"
    shutil.copyfile(TONE, recording)
    try:
        window.activateWindow()
        player = "document.querySelector('audio[aria-label=\"Recording\"]')"
        wait_until(lambda: evaluate(window, f"!!{player}?.src.startsWith('blob:')"))
        assert evaluate(window, "document.body.innerText.includes('from Downloads')")
    finally:
        recording.unlink()


def test_downloads_is_found_where_qt_says(aqt: ModuleType) -> None:
    from aqt.qt import QStandardPaths

    # The add-on's own code, since the `aqt` fixture replaced the function.
    from hebrew_editor.gui import window

    expected, *_ = QStandardPaths.standardLocations(
        QStandardPaths.StandardLocation.DownloadLocation
    )
    assert window.downloads_folder() == Path(expected)


def test_a_button_on_the_page_may_copy_to_the_clipboard(window: Any) -> None:
    from aqt.qt import QPoint, Qt
    from PyQt6.QtTest import QTest

    # A real click, since Chromium asks for permission otherwise. The offscreen platform has a
    # clipboard of its own, so this leaves the real one alone.
    evaluate(
        window,
        """
        const button = document.createElement('button');
        button.style = 'position: fixed; inset: 0; z-index: 999';
        button.onclick = () =>
          navigator.clipboard.writeText('כלב').then(() => (window.copied = true));
        document.body.append(button);
        """,
    )
    # PyQt's types miss that this is static.
    QTest.mouseClick(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), Qt.MouseButton.LeftButton, pos=QPoint(200, 200)
    )

    wait_until(lambda: evaluate(window, "window.copied === true"))


def test_a_right_click_can_paste_into_a_field(aqt: ModuleType, window: Any) -> None:
    from aqt.qt import QMenu, QPoint, Qt
    from PyQt6.QtTest import QTest

    # The offscreen platform has a clipboard of its own, so this leaves the real one alone.
    aqt.mw.app.clipboard().setText("כלב")
    x, y = evaluate(
        window,
        f"""
        const box = {FIRST_FIELD}.getBoundingClientRect();
        [box.x + box.width / 2, box.y + box.height / 2]
        """,
    )
    QTest.mouseClick(  # ty: ignore[no-matching-overload]
        window.web.focusProxy(), Qt.MouseButton.RightButton, pos=QPoint(int(x), int(y))
    )
    wait_until(lambda: window.web.findChildren(QMenu))
    [menu] = window.web.findChildren(QMenu)
    [paste] = [action for action in menu.actions() if action.text() == "Paste"]
    paste.trigger()
    menu.close()

    wait_until(lambda: typed_word(window) == "כלב")


def test_a_right_click_on_ankis_own_page_gains_no_paste(aqt: ModuleType) -> None:
    from aqt.qt import QMenu

    menu = QMenu()
    aqt.gui_hooks.webview_will_show_context_menu(aqt.mw.web, menu)

    assert menu.actions() == []


@pytest.mark.parametrize(
    ("file", "attached", "has_loaded"),
    [
        (MEDIA_FIXTURES / "school.jpg", "img[alt='Attachment 1']", "naturalWidth > 0"),
        (TONE, "audio[aria-label='Recording']", "readyState > 0"),
    ],
    ids=["picture", "recording"],
)
def test_a_dropped_file_is_attached(
    window: Any, file: Path, attached: str, has_loaded: str
) -> None:
    drop(window, file)

    wait_until(lambda: evaluate(window, f'document.querySelector("{attached}")?.{has_loaded}'))


def test_a_dropped_recording_is_leveled(window: Any) -> None:
    """Anki's browser leaves out some audio formats, so this checks that it decodes an MP3."""
    # The page may not `fetch` a blob URL, so this reads the bytes as it makes one.
    evaluate(
        window,
        """const createObjectURL = URL.createObjectURL;
        URL.createObjectURL = (blob) => {
          blob.arrayBuffer().then((buffer) => (window.played = [...new Uint8Array(buffer)]));
          return createObjectURL(blob);
        }; 0""",
    )

    drop(window, TONE)

    wait_until(lambda: evaluate(window, "window.played !== undefined"))
    played = bytes(int(byte) for byte in evaluate(window, "window.played"))
    assert len(played) == TONE.stat().st_size
    assert played != TONE.read_bytes()
