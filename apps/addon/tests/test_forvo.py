import sys
from collections.abc import Iterator
from http import HTTPStatus
from pathlib import Path

import pytest

from hebrew_editor import forvo
from hebrew_editor.api_response import LearnerFacingError


@pytest.fixture
def no_permission(monkeypatch: pytest.MonkeyPatch) -> None:
    """Every folder refused, as macOS does once the learner clicks Don't Allow."""

    def refuse(_folder: Path) -> Iterator[Path]:
        raise PermissionError(1, "Operation not permitted")

    monkeypatch.setattr(Path, "iterdir", refuse)


def test_list_downloads_says_where_a_mac_lets_anki_read_the_folder(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, no_permission: None
) -> None:
    monkeypatch.setattr(sys, "platform", "darwin")

    listing = forvo.list_downloads(tmp_path)

    assert listing["kind"] == "unreadable"
    assert "“Files & Folders”" in listing["message"]


def test_list_downloads_names_no_mac_setting_elsewhere(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, no_permission: None
) -> None:
    monkeypatch.setattr(sys, "platform", "win32")

    listing = forvo.list_downloads(tmp_path)

    assert listing["kind"] == "unreadable"
    assert "System Settings" not in listing["message"]


def test_a_missing_folder_is_unreadable(tmp_path: Path) -> None:
    missing = tmp_path / "missing"

    listing = forvo.list_downloads(missing)
    assert listing["kind"] == "unreadable"
    assert "can't find your Downloads folder" in listing["message"]

    with pytest.raises(LearnerFacingError) as refused:
        forvo.read_download(missing, "pronunciation_he_דג.mp3")
    assert refused.value.status == HTTPStatus.SERVICE_UNAVAILABLE
    assert refused.value.message == listing["message"]


def test_read_download_says_why_the_folder_cannot_be_read(
    tmp_path: Path, no_permission: None
) -> None:
    listing = forvo.list_downloads(tmp_path)
    assert listing["kind"] == "unreadable"

    with pytest.raises(LearnerFacingError) as refused:
        forvo.read_download(tmp_path, "pronunciation_he_דג.mp3")
    assert refused.value.message == listing["message"]
