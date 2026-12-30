from pathlib import Path

import pytest

from hebrew_editor_dev.packaging.dictionary_source import require_source
from hebrew_editor_dev.paths import DICTIONARY_FIXTURE


def test_require_source_refuses_another_dictionary() -> None:
    with pytest.raises(ValueError, match="isn't the dictionary"):
        require_source(DICTIONARY_FIXTURE)


def test_require_source_says_when_there_is_no_dictionary(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="There is no dictionary at"):
        require_source(tmp_path / "missing.jsonl")
