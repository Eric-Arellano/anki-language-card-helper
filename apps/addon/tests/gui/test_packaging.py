from pathlib import Path
from types import ModuleType

from hebrew_editor_dev.install import PACKAGE_NAME
from hebrew_editor_dev.packaging.addon_file import write_addon_file


def test_anki_installs_the_file_a_release_ships(
    aqt: ModuleType, tmp_path: Path, dictionary_index: Path
) -> None:
    from aqt.addons import InstallOk

    file = tmp_path / "hebrew-card-helper.ankiaddon"
    write_addon_file(file, version="0.1.0", dictionary_index=dictionary_index)

    addons = aqt.mw.addonManager
    assert addons.install(str(file)) == InstallOk(
        name="Hebrew card helper", conflicts=set(), compatible=True
    )
    assert addons.addon_meta(PACKAGE_NAME).human_version == "0.1.0"
    installed = Path(addons.addonsFolder(PACKAGE_NAME))
    shipped = {path.name for path in installed.iterdir()}
    assert shipped >= {"__init__.py", "hebrew.sqlite", "LICENSE", "LICENSE-dictionary.txt", "web"}
    assert shipped.isdisjoint({"__pycache__", "user_files", "hebrew_editor_dev"})
    assert {"index.html", "licenses.md"} <= {path.name for path in (installed / "web").iterdir()}
