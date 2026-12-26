import json
import shutil
import tempfile
import zipfile
from pathlib import Path

from hebrew_editor.learner_site import HOME_PAGE_URL
from hebrew_editor_dev.install import PACKAGE_NAME, copy_addon
from hebrew_editor_dev.packaging import dictionary_source
from hebrew_editor_dev.paths import REPO_ROOT

# The oldest Anki the add-on has run in, as Anki's own `int_version` spells 26.9.5. An older one
# installs the add-on but leaves it off, and tells the learner why. Bumping Anki in
# `pyproject.toml` needn't raise this.
OLDEST_ANKI = 260905


def write_addon_file(file: Path, *, version: str, dictionary_index: Path) -> None:
    """Zip the add-on into `file`, with the last built editor."""
    manifest = {
        "package": PACKAGE_NAME,
        "name": "Hebrew card helper",
        "human_version": version,
        "min_point_version": OLDEST_ANKI,
        "homepage": HOME_PAGE_URL,
    }
    with tempfile.TemporaryDirectory() as temporary:
        folder = Path(temporary) / PACKAGE_NAME
        copy_addon(folder, with_build=True, dictionary_index=dictionary_index)
        (folder / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        shutil.copyfile(REPO_ROOT / "LICENSE", folder / "LICENSE")
        (folder / "LICENSE-dictionary.txt").write_text(dictionary_source.LICENSE, encoding="utf-8")

        file.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(file, "w", zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(folder.rglob("*")):
                if path.is_file():
                    archive.write(path, path.relative_to(folder))
