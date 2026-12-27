import shutil
from collections import deque
from dataclasses import replace
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Self

from anki.collection import Collection

from hebrew_editor.addon_files import AddonFiles, private_folder_in
from hebrew_editor.claude_key import save_key
from hebrew_editor_dev.paths import TONE
from hebrew_editor_dev.sandbox.claude_replies import NOTHING_QUEUED, ClaudeReply
from hebrew_editor_dev.sandbox.collection import empty_collection, sample_collection
from hebrew_editor_dev.sandbox.scenario import (
    SAMPLES_ALONE,
    Scenario,
    read_scenario,
    seed_scenario,
)


class Sandbox:
    """A collection in a folder of its own, Claude's replies to come, a Forvo folder, and the
    add-on's private folder, all of which a reset replaces. Leaving its `with` block deletes
    them."""

    def __init__(
        self, scenario: str | None = None, *, dictionary_index: Path | None = None
    ) -> None:
        self._dictionary_index = dictionary_index
        # The editor reads the Forvo folder from its start, so the folder outlives each reset.
        # The sandbox makes it, rather than being handed one, because a reset empties it.
        self._forvo_folder = TemporaryDirectory(prefix="forvo-downloads-")
        self.forvo_downloads = Path(self._forvo_folder.name)
        self._folder, self.collection, loaded = _open(scenario)
        self._apply(loaded)

    def reset(self, scenario: str | None = None) -> None:
        # Opened first, so a scenario that fails to load leaves the sandbox as it was.
        folder, collection, loaded = _open(scenario)
        self._close_collection()
        self._folder, self.collection = folder, collection
        self._apply(loaded)

    @property
    def addon_files(self) -> AddonFiles:
        folder = Path(self._folder.name)
        files = AddonFiles.in_folder(
            folder, private_folder=private_folder_in(folder), downloads=self.forvo_downloads
        )
        if self._dictionary_index is None or not self._has_dictionary_index:
            # The folder holds no index, which the add-on reports as it would in Anki.
            return files
        return replace(files, dictionary_index=self._dictionary_index)

    def next_claude_reply(self) -> ClaudeReply:
        return self.claude_replies.popleft() if self.claude_replies else NOTHING_QUEUED

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *_: object) -> None:
        self._close_collection()
        self._forvo_folder.cleanup()

    def _apply(self, scenario: Scenario) -> None:
        self._has_dictionary_index = scenario.has_dictionary_index
        if scenario.has_claude_key:
            # Never a real one, so nothing done here can bill it.
            save_key(self.addon_files.private_folder, "sandbox-placeholder-key")
        self.claude_replies = deque(scenario.claude_replies)
        self.key_check = scenario.key_check
        for path in self.forvo_downloads.iterdir():
            path.unlink()
        for filename in scenario.forvo_downloads:
            shutil.copyfile(TONE, self.forvo_downloads / filename)

    def _close_collection(self) -> None:
        self.collection.close()
        self._folder.cleanup()


def _open(name: str | None) -> tuple[TemporaryDirectory[str], Collection, Scenario]:
    scenario = SAMPLES_ALONE if name is None else read_scenario(name)
    folder = TemporaryDirectory(prefix="anki-sandbox-")
    make_collection = sample_collection if scenario.is_set_up else empty_collection
    collection = make_collection(Path(folder.name))
    try:
        seed_scenario(collection, scenario)
    except Exception:
        collection.close()
        folder.cleanup()
        raise
    return folder, collection, scenario
