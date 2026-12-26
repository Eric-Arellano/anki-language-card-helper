"""The recordings the learner downloaded from Forvo. This only ever reads the Downloads folder, and
opens a file only by a name the folder's own listing holds, so no path the page sends reaches the
disk.

macOS asks the learner before Anki may read Downloads, and blocks the thread that reads until they
answer.
"""

import re
import sys
from http import HTTPStatus
from pathlib import Path
from typing import Literal, TypedDict

from .api_response import LearnerFacingError

# What `FORVO_FILENAME` in `apps/editor/src/lib/media/forvo-filename.ts` matches. The page reads the
# word in the name.
FORVO_FILENAME = re.compile(r"pronunciation_he_.+\.mp3")


class ForvoFilenames(TypedDict):
    kind: Literal["listed"]
    filenames: list[str]


class UnreadableDownloads(TypedDict):
    kind: Literal["unreadable"]
    message: str


def list_downloads(downloads: Path) -> ForvoFilenames | UnreadableDownloads:
    """The name of every Forvo download in the `downloads` folder, in name order."""
    try:
        return {"kind": "listed", "filenames": _forvo_filenames(downloads)}
    except (PermissionError, FileNotFoundError) as error:
        return {"kind": "unreadable", "message": _why_unreadable(error)}


def read_download(downloads: Path, filename: str) -> bytes:
    try:
        filenames = _forvo_filenames(downloads)
    except (PermissionError, FileNotFoundError) as error:
        raise LearnerFacingError(HTTPStatus.SERVICE_UNAVAILABLE, _why_unreadable(error)) from None
    if filename not in filenames:
        raise LearnerFacingError(
            HTTPStatus.NOT_FOUND,
            f"Your Downloads folder has no recording named {filename}. "
            "Download the recording again.",
        )
    return (downloads / filename).read_bytes()


def _forvo_filenames(downloads: Path) -> list[str]:
    return sorted(path.name for path in downloads.iterdir() if FORVO_FILENAME.fullmatch(path.name))


def _why_unreadable(error: PermissionError | FileNotFoundError) -> str:
    choose_file = "You can still add a recording with the “Choose file” button."
    if isinstance(error, FileNotFoundError):
        return f"Anki can't find your Downloads folder. {choose_file}"
    if sys.platform != "darwin":
        return f"Anki isn't allowed to read your Downloads folder. {choose_file}"
    return (
        "Anki isn't allowed to read your Downloads folder. To allow Anki, open System Settings, "
        "choose “Privacy & Security”, then “Files & Folders”, and turn on “Downloads Folder” under "
        f"Anki. {choose_file}"
    )
