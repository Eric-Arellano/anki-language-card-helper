import shutil
import subprocess
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor import api
from hebrew_editor.addon_files import AddonFiles
from hebrew_editor.api_response import ApiResponse, answer_or_error
from hebrew_editor.claude import anthropic_api
from hebrew_editor_dev.paths import DICTIONARY_FIXTURE, REPO_ROOT
from hebrew_editor_dev.sandbox.collection import sample_collection
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.fake_anthropic import FakeAnthropic, fake_anthropic


@pytest.fixture
def collection(tmp_path: Path) -> Iterator[Collection]:
    collection = sample_collection(tmp_path)
    yield collection
    collection.close()


@pytest.fixture
def files(tmp_path: Path) -> AddonFiles:
    """Only `downloads` exists until a test puts the others there."""
    downloads = tmp_path / "Downloads"
    downloads.mkdir()
    return AddonFiles.in_folder(tmp_path, private_folder=tmp_path / "private", downloads=downloads)


@pytest.fixture
def ask(collection: Collection, files: AddonFiles) -> Ask:
    """Answers a method, path and body at once, whichever thread Anki would answer on."""

    def ask(method: str, path: str, body: bytes) -> ApiResponse:
        match api.route(files, api.ApiRequest(method, path, {}, body)):
            case api.OnMainThread(answer_from):
                return answer_or_error(lambda: answer_from(collection))
            case api.InBackground(answer):
                return answer_or_error(answer)

    return ask


@pytest.fixture
def anthropic(monkeypatch: pytest.MonkeyPatch) -> Iterator[FakeAnthropic]:
    with fake_anthropic() as fake:
        monkeypatch.setattr(anthropic_api, "ORIGIN", fake.origin)
        yield fake


@pytest.fixture(scope="session")
def run_in_dictionary_package() -> Callable[..., str]:
    """Runs a script in `packages/dictionary` with these arguments, and returns what it prints.
    Arguments are ASCII, since Windows would pass Hebrew on in another encoding."""
    node = shutil.which("node")
    assert node is not None

    def run(script: str, *arguments: str | Path) -> str:
        return subprocess.run(
            [node, "--input-type=module", "--eval", script, *arguments],
            cwd=REPO_ROOT / "packages" / "dictionary",
            check=True,
            stdout=subprocess.PIPE,
            encoding="utf-8",
        ).stdout

    return run


@pytest.fixture(scope="session")
def dictionary_index(
    tmp_path_factory: pytest.TempPathFactory, run_in_dictionary_package: Callable[..., str]
) -> Path:
    """The index of the fixture dictionary, which only the TypeScript can build."""
    index = tmp_path_factory.mktemp("dictionary") / "hebrew.sqlite"
    script = """
      import { buildIndex } from './src/build.ts';
      const [source, index] = process.argv.slice(1);
      await buildIndex({ source, index });
    """
    run_in_dictionary_package(script, DICTIONARY_FIXTURE, index)
    return index
