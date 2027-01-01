"""Storing a word's pictures and recordings in Anki's media folder. The cases in
`tests/contract/page-writes.json` are its spec.
"""

import base64
import re
from http import HTTPStatus
from typing import TypedDict

from anki.collection import Collection

from ..api_response import AppBug

# Card webviews load from the media folder, so a stored `.html` or `.svg` could run script there.
STORABLE_FILENAME = re.compile(r"[^/\\]+\.(jpg|mp3)")


class StoredMedia(TypedDict):
    filename: str


def store_media(collection: Collection, request: object) -> StoredMedia:
    match request:
        case {"filename": str(filename), "data": str(data), **rest} if (
            not rest and STORABLE_FILENAME.fullmatch(filename) and _is_base64(data)
        ):
            pass
        case _:
            raise AppBug(
                HTTPStatus.BAD_REQUEST,
                "filename must be a .jpg or .mp3 file name, and data its bytes in base64",
            )
    # With the name taken by different bytes, Anki stores these under a new name.
    stored_filename = collection.media.write_data(filename, base64.b64decode(data))
    return {"filename": stored_filename}


def _is_base64(data: str) -> bool:
    try:
        return base64.b64decode(data, validate=True) != b""
    except ValueError:
        return False
