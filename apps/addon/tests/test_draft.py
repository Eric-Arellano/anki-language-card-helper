from pathlib import Path

from anki.collection import Collection

from hebrew_editor.draft import draft_file, read_draft, write_draft


def test_read_draft_answers_none_for_a_file_it_cannot_read(tmp_path: Path) -> None:
    file = tmp_path / "User 1.json"
    file.write_bytes(b'{"word": "\xff')

    assert read_draft(file) is None


def test_write_draft_keeps_no_draft_for_none(tmp_path: Path) -> None:
    file = tmp_path / "User 1.json"
    write_draft(file, {"word": "כלב"})

    write_draft(file, None)
    write_draft(file, None)

    assert list(tmp_path.iterdir()) == []


def test_draft_file_is_each_profiles_own(tmp_path: Path) -> None:
    files = []
    for profile in ("User 1", "Dr. Levi"):
        (tmp_path / profile).mkdir()
        collection = Collection(str(tmp_path / profile / "collection.anki2"))
        files.append(draft_file(tmp_path, collection))
        collection.close()

    assert files == [tmp_path / "drafts" / "User 1.json", tmp_path / "drafts" / "Dr. Levi.json"]
