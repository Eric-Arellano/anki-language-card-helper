"""`just sandbox-anki` and `just sandbox-anki-dev`: open a second Anki, so my real one and its
collection are never opened. Its folder outlives it, so cards made there are still there the next
time. Delete the folder to start over."""

import os
import sys

from hebrew_editor_dev.dev_anki.data_folder import addon_path, make_data_folder
from hebrew_editor_dev.dev_anki.dev_server import dev_server, load_editor_from
from hebrew_editor_dev.install import install_addon, set_claude_key_from_env
from hebrew_editor_dev.paths import DICTIONARY_INDEX, REPO_ROOT

DATA_FOLDER = REPO_ROOT / "apps" / "addon" / ".anki"


def main() -> None:
    try:
        if sys.argv[1:] == ["--dev-server"]:
            with dev_server() as url:
                run_anki(url)
        else:
            run_anki()
    except (FileNotFoundError, ChildProcessError) as error:
        sys.exit(str(error))


def run_anki(dev_server_url: str | None = None) -> None:
    # Anki hands a launch to a copy already running under the same key, which would be my real one.
    # Keyed by the folder, so each worktree can run its own. `aqt` reads this as it is imported.
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-{DATA_FOLDER}"
    import aqt

    if not DATA_FOLDER.exists():
        make_data_folder(DATA_FOLDER)
    addon = addon_path(DATA_FOLDER)
    if not DICTIONARY_INDEX.exists():
        print("No dictionary in data/, so this Anki can't look words up. The README says how.")
    install_addon(
        addon,
        with_build=dev_server_url is None,
        dictionary_index=DICTIONARY_INDEX if DICTIONARY_INDEX.exists() else None,
    )
    # On each launch, so a key changed in `.env` replaces the one an earlier launch left.
    if set_claude_key_from_env(DATA_FOLDER):
        print("Claude is real here, unlike in `pnpm sandbox`: each click bills the key in `.env`.")
    if dev_server_url is not None:
        aqt.gui_hooks.main_window_did_init.append(lambda: load_editor_from(dev_server_url))
    sys.argv = ["anki", "-b", str(DATA_FOLDER)]
    aqt.run()


if __name__ == "__main__":
    main()
