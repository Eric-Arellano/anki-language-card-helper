from collections.abc import Iterator
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor_dev.sandbox.collection import empty_collection


@pytest.fixture
def collection(tmp_path: Path) -> Iterator[Collection]:
    """An Anki that holds nothing of ours, which each test may set up as a learner's might be."""
    collection = empty_collection(tmp_path)
    yield collection
    collection.close()
