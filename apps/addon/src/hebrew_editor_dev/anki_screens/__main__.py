"""`just anki-screens`: rewrites the pictures of Anki's own windows in `apps/docs/src/assets/`."""

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from hebrew_editor_dev.dev_anki.data_folder import addon_path, make_data_folder
from hebrew_editor_dev.install import install_addon
from hebrew_editor_dev.paths import REPO_ROOT
from hebrew_editor_dev.sandbox.collection import sample_collection

ANKI = Path("/Applications/Anki.app/Contents/MacOS/Anki")
CAPTURE = Path(__file__).with_name("capture.py")
ASSETS = REPO_ROOT / "apps" / "docs" / "src" / "assets"
TIMEOUT_SECONDS = 180


def main() -> None:
    if not ANKI.exists():
        sys.exit(f"Install Anki desktop at {ANKI.parents[2]} first.")
    # Before Anki overwrites the pictures, which would otherwise be left uncompressed.
    if shutil.which("oxipng") is None:
        sys.exit("Compressing the pictures needs oxipng: brew install oxipng")
    with tempfile.TemporaryDirectory() as scratch:
        base = Path(scratch) / "base"
        sample_collection(make_data_folder(base)).close()
        addon = base / "addons21" / "capture"
        addon.mkdir(parents=True)
        shutil.copyfile(CAPTURE, addon / "__init__.py")
        # With no key, so its key dialog opens on the setup help and asks Anthropic nothing.
        install_addon(addon_path(base))
        log = Path(scratch) / "log.txt"
        log.touch()
        env = {
            **os.environ,
            # Anki lets one copy run per user name, from `getpass.getuser()`, and a second launch
            # hands its arguments to the first and exits. Another name keeps an Anki that is
            # already open, and the collection it holds, out of this.
            "LOGNAME": "anki-screens",
            "USER": "anki-screens",
            "CAPTURE_OUT": str(ASSETS),
            "CAPTURE_LOG": str(log),
        }
        # `-b` makes the scratch folder Anki's whole world: its profiles, collection and add-ons.
        # `-l en`, because the site names Anki's buttons by their English labels.
        command = [str(ANKI), "-b", str(base), "-l", "en"]
        try:
            subprocess.run(command, env=env, timeout=TIMEOUT_SECONDS, capture_output=True)
        except subprocess.TimeoutExpired:
            print(f"Anki didn't finish within {TIMEOUT_SECONDS} seconds.", file=sys.stderr)
        lines = log.read_text(encoding="utf-8").splitlines()
    print("\n".join(lines))
    written = [Path(line.removeprefix("wrote ")) for line in lines if line.startswith("wrote ")]
    for path in written:
        subprocess.run(
            ["oxipng", "--quiet", "--opt", "4", "--strip", "safe", str(path)], check=True
        )
    if "done" not in lines:
        sys.exit(1)


if __name__ == "__main__":
    main()
