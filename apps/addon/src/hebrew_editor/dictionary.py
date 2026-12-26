"""The Wiktionary index, answering the page's query. What to ask it, and what to make of its rows,
is the page's business, in `packages/dictionary/`."""

import json
import sqlite3
from contextlib import closing
from http import HTTPStatus
from pathlib import Path
from typing import TypedDict

from .api_response import ApiError

# In the add-on's own folder.
INDEX_FILENAME = "hebrew.sqlite"
# `INDEX_SCHEMA_VERSION` in `packages/dictionary/src/build.ts`, which a test checks this against.
SCHEMA_VERSION = "10"


class IndexReply(TypedDict):
    rows: list[dict[str, object]]


def query_entries(index: Path, query: object) -> IndexReply:
    """The rows filed under the query's keys, as SQLite holds them."""
    match query:
        case {"lookupKeys": list(keys), **rest} if not rest and _are_strings(keys):
            column = "key"
        case {"defectiveKeys": list(keys), **rest} if not rest and _are_strings(keys):
            column = "defective_key"
        case _:
            raise ApiError(
                HTTPStatus.BAD_REQUEST, "The body must be { lookupKeys } or { defectiveKeys }"
            )
    if not index.is_file():
        raise _unavailable("The add-on has no dictionary index.")

    with closing(sqlite3.connect(f"{index.as_uri()}?mode=ro", uri=True)) as database:
        [version] = database.execute(
            "SELECT value FROM meta WHERE name = 'schema_version'"
        ).fetchone()
        if version != SCHEMA_VERSION:
            raise _unavailable(
                f"The add-on's dictionary index has version {version}, not {SCHEMA_VERSION}."
            )
        database.row_factory = sqlite3.Row
        # `column` is one of the two above, and the keys are bound, so no part of the request
        # reaches the SQL.
        rows = database.execute(
            f"""
            SELECT keys.key, keys.defective_key, keys.is_title, entries.*
            FROM keys JOIN entries ON entries.id = keys.entry_id
            WHERE keys.{column} IN (SELECT value FROM json_each(?))
            ORDER BY entries.id, keys.rowid
            """,
            [json.dumps(keys)],
        )
        return {"rows": [dict(row) for row in rows]}


def _are_strings(keys: list[object]) -> bool:
    return all(isinstance(key, str) for key in keys)


def _unavailable(details: str) -> ApiError:
    return ApiError(
        HTTPStatus.SERVICE_UNAVAILABLE,
        "This app can't look words up in Wiktionary yet. "
        "Send the details to whoever set up the app for you.",
        details=details,
    )
