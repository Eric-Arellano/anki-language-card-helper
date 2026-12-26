import stat
import sys
from pathlib import Path

import pytest

from hebrew_editor import anthropic_api
from hebrew_editor.claude_key import check_key, claude_access, read_key, remove_key, save_key
from hebrew_editor_dev.testing.fake_anthropic import FakeAnthropic


def test_a_key_is_kept_until_it_is_replaced_or_removed(tmp_path: Path) -> None:
    private_folder = tmp_path / "private"
    assert read_key(private_folder) is None
    assert claude_access(private_folder) == {"kind": "noKey"}

    save_key(private_folder, "sk-ant-first")
    save_key(private_folder, "sk-ant-second")
    assert read_key(private_folder) == "sk-ant-second"
    assert claude_access(private_folder) == {"kind": "ready"}
    assert [file.name for file in private_folder.iterdir()] == ["claude-key"]

    remove_key(private_folder)
    remove_key(private_folder)
    assert read_key(private_folder) is None


@pytest.mark.skipif(sys.platform == "win32", reason="Windows has no such modes")
def test_only_the_learners_account_may_read_the_key(tmp_path: Path) -> None:
    save_key(tmp_path, "sk-ant-key")

    assert stat.S_IMODE((tmp_path / "claude-key").stat().st_mode) == 0o600


def test_a_failed_save_keeps_the_last_key_and_leaves_no_other_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    save_key(tmp_path, "sk-ant-first")

    def fail(_partial: Path, _file: Path) -> None:
        raise PermissionError

    monkeypatch.setattr(Path, "replace", fail)
    with pytest.raises(PermissionError):
        save_key(tmp_path, "sk-ant-second")

    assert read_key(tmp_path) == "sk-ant-first"
    assert [file.name for file in tmp_path.iterdir()] == ["claude-key"]


@pytest.mark.parametrize(
    ("text", "key"),
    [("sk-ant-key\n", "sk-ant-key"), ("", None), ("sk-ant\nkey", None), ("מפתח", None)],
)
def test_read_key_answers_only_what_could_be_a_key(
    tmp_path: Path, text: str, key: str | None
) -> None:
    (tmp_path / "claude-key").write_text(text, encoding="utf-8")

    assert read_key(tmp_path) == key


def test_a_key_file_that_is_not_text_counts_as_no_key_until_it_is_replaced(tmp_path: Path) -> None:
    (tmp_path / "claude-key").write_bytes(b"sk-ant-\xff")

    assert claude_access(tmp_path) == {"kind": "noKey"}

    save_key(tmp_path, "sk-ant-key")
    assert read_key(tmp_path) == "sk-ant-key"


@pytest.mark.parametrize(
    ("status", "result"),
    [(200, "accepted"), (401, "refused"), (307, "unclear"), (529, "unclear")],
)
def test_check_key_asks_anthropic_for_no_more_than_a_model(
    anthropic: FakeAnthropic, status: int, result: str
) -> None:
    anthropic.status = status
    anthropic.headers = {"location": f"{anthropic.origin}/elsewhere"}

    assert check_key("sk-ant-key") == result
    [sent] = anthropic.requests
    assert (sent.method, sent.path) == ("GET", "/v1/models?limit=1")
    assert sent.headers["x-api-key"] == "sk-ant-key"


def test_check_key_says_when_anthropic_cannot_be_reached(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(anthropic_api, "ORIGIN", "http://127.0.0.1:1")

    assert check_key("sk-ant-key") == "unreachable"
