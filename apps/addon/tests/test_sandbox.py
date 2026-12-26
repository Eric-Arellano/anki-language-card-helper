from pathlib import Path

import pytest

from hebrew_editor.claude_key import claude_access
from hebrew_editor_dev.paths import CLAUDE_FIXTURES, TONE
from hebrew_editor_dev.sandbox.claude_replies import NOTHING_QUEUED
from hebrew_editor_dev.sandbox.collection import seed_notes
from hebrew_editor_dev.sandbox.sandbox import Sandbox

BAYIT_QUERY = '"note:Hebrew" "Word:*בית*"'
LALECHET_DOWNLOADS = ["pronunciation_he_הלך.mp3", "pronunciation_he_ללכת.mp3"]


def test_sandbox_fills_the_forvo_folder_and_a_reset_empties_it() -> None:
    with Sandbox("forvo-lalechet") as sandbox:
        assert sorted(path.name for path in sandbox.forvo_downloads.iterdir()) == LALECHET_DOWNLOADS
        for filename in LALECHET_DOWNLOADS:
            assert (sandbox.forvo_downloads / filename).read_bytes() == TONE.read_bytes()

        sandbox.reset("bayit")

        assert list(sandbox.forvo_downloads.iterdir()) == []


def test_sandbox_deletes_its_folders_when_its_block_ends() -> None:
    with Sandbox() as sandbox:
        folders = [sandbox.forvo_downloads, Path(sandbox.collection.path).parent]
        assert all(folder.is_dir() for folder in folders)

    assert not any(folder.exists() for folder in folders)


def test_sandbox_replays_the_scenarios_claude_replies_in_order_then_refuses() -> None:
    with Sandbox("claude-spend-cap") as sandbox:
        cap = sandbox.next_claude_reply()
        assert (cap.status, cap.body) == (
            429,
            (CLAUDE_FIXTURES / "spend-cap-reached.json").read_bytes(),
        )
        assert sandbox.next_claude_reply() == NOTHING_QUEUED

        sandbox.reset("claude-spend-cap")

        assert sandbox.next_claude_reply() == cap


def test_sandbox_reset_discards_the_notes_added_since() -> None:
    with Sandbox() as sandbox:
        seed_notes(sandbox.collection, "notes-info-bayit.json")
        assert len(sandbox.collection.find_notes(BAYIT_QUERY)) == 5

        sandbox.reset()

        assert sandbox.collection.find_notes(BAYIT_QUERY) == []


def test_sandbox_reset_keeps_the_sandbox_as_it_was_when_a_scenario_fails() -> None:
    with Sandbox("forvo-lalechet") as sandbox:
        seed_notes(sandbox.collection, "notes-info-bayit.json")

        with pytest.raises(ValueError, match="tests/scenarios/ has no scenario missing"):
            sandbox.reset("missing")

        assert len(sandbox.collection.find_notes(BAYIT_QUERY)) == 5
        assert sorted(path.name for path in sandbox.forvo_downloads.iterdir()) == LALECHET_DOWNLOADS


def test_sandbox_has_a_claude_key_unless_the_scenario_leaves_it_out() -> None:
    with Sandbox() as sandbox:
        assert claude_access(sandbox.addon_files.private_folder) == {"kind": "ready"}

        sandbox.reset("no-claude-key")

        assert claude_access(sandbox.addon_files.private_folder) == {"kind": "noKey"}


def test_sandbox_has_its_dictionary_index_unless_the_scenario_leaves_it_out(
    dictionary_index: Path,
) -> None:
    with Sandbox("no-dictionary-index", dictionary_index=dictionary_index) as sandbox:
        assert not sandbox.addon_files.dictionary_index.exists()

        sandbox.reset()

        assert sandbox.addon_files.dictionary_index == dictionary_index
