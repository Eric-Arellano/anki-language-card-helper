import json
import re
import shutil
import sqlite3
from collections.abc import Callable
from contextlib import closing
from http import HTTPStatus
from pathlib import Path

import pytest

from hebrew_editor import dictionary
from hebrew_editor.api_response import ApiError
from hebrew_editor.sandbox.collection import REPO_ROOT


def test_query_entries_answers_as_the_typescript_does(
    dictionary_index: Path, run_in_dictionary_package: Callable[..., str]
) -> None:
    queries = [
        {"lookupKeys": ["כלב"]},
        {"lookupKeys": ["ספר", "חתול", "זזזז"]},
        {"defectiveKeys": ["שלחנ", "דבר"]},
        {"lookupKeys": []},
    ]
    script = """
      import { localIndex } from './src/testing/local-index.ts';
      const [index, queries] = process.argv.slice(1);
      const ask = localIndex({ index });
      console.log(JSON.stringify(await Promise.all(JSON.parse(queries).map(ask))));
    """
    asked = run_in_dictionary_package(script, dictionary_index, json.dumps(queries))
    expected = json.loads(asked)
    assert [bool(reply["rows"]) for reply in expected] == [True, True, True, False]

    assert [dictionary.query_entries(dictionary_index, query) for query in queries] == expected


def test_schema_version_is_the_one_the_typescript_builds() -> None:
    build = (REPO_ROOT / "packages/dictionary/src/build.ts").read_text(encoding="utf-8")

    assert re.findall(r"INDEX_SCHEMA_VERSION = '(\d+)'", build) == [dictionary.SCHEMA_VERSION]


def test_query_entries_refuses_without_an_index(tmp_path: Path) -> None:
    index = tmp_path / "hebrew.sqlite"

    with pytest.raises(ApiError) as refused:
        dictionary.query_entries(index, {"lookupKeys": ["כלב"]})

    assert refused.value.status == HTTPStatus.SERVICE_UNAVAILABLE
    assert refused.value.details == "The add-on has no dictionary index."
    assert not index.exists()


def test_query_entries_refuses_an_index_of_another_version(
    tmp_path: Path, dictionary_index: Path
) -> None:
    older = tmp_path / "hebrew.sqlite"
    shutil.copyfile(dictionary_index, older)
    with closing(sqlite3.connect(older)) as database:
        database.execute("UPDATE meta SET value = '0' WHERE name = 'schema_version'")
        database.commit()

    with pytest.raises(ApiError) as refused:
        dictionary.query_entries(older, {"lookupKeys": ["כלב"]})

    assert refused.value.status == HTTPStatus.SERVICE_UNAVAILABLE
    assert refused.value.details is not None
    assert "has version 0" in refused.value.details
