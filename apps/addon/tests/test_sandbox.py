import tempfile
from pathlib import Path

import pytest

from hebrew_editor.claude.key import claude_access
from hebrew_editor_dev.paths import CLAUDE_FIXTURES, TONE
from hebrew_editor_dev.sandbox import scenario as scenario_module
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


def test_sandbox_holds_nothing_of_ours_when_the_scenario_says_so() -> None:
    with Sandbox("nothing-set-up") as sandbox:
        assert sandbox.collection.find_notes("") == []
        assert sandbox.collection.models.by_name("Hebrew") is None


@pytest.mark.parametrize(
    ("scenario", "error"),
    [
        ("missing", "tests/scenarios/ has no scenario missing"),
        ("names-a-missing-fixture", "notes-info-missing.json"),
    ],
)
def test_sandbox_reset_keeps_the_sandbox_as_it_was_when_a_scenario_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, scenario: str, error: str
) -> None:
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    with Sandbox("forvo-lalechet") as sandbox:
        seed_notes(sandbox.collection, "notes-info-bayit.json")
        scenarios = tmp_path / "scenarios"
        scenarios.mkdir()
        (scenarios / "names-a-missing-fixture.json").write_text(
            '{"notes": ["notes-info-missing.json"]}', encoding="utf-8"
        )
        monkeypatch.setattr(scenario_module, "SCENARIOS", scenarios)
        folders = set(tmp_path.iterdir())

        with pytest.raises((ValueError, OSError), match=error):
            sandbox.reset(scenario)

        assert len(sandbox.collection.find_notes(BAYIT_QUERY)) == 5
        assert sorted(path.name for path in sandbox.forvo_downloads.iterdir()) == LALECHET_DOWNLOADS
        assert set(tmp_path.iterdir()) == folders
