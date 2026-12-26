import pytest

from hebrew_editor_dev.packaging.dictionary_source import require_source
from hebrew_editor_dev.paths import DICTIONARY_FIXTURE


def test_require_source_refuses_another_dictionary() -> None:
    with pytest.raises(ValueError, match="isn't the dictionary"):
        require_source(DICTIONARY_FIXTURE)
