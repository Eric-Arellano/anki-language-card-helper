"""`just sandbox-anki` and `just sandbox-anki-dev`: open a second Anki, so my real one and its
collection are never opened. Quitting it deletes its folder.

*Rejected: a folder kept between launches, because the add-on never migrates a note type it made, so
a renamed field left that Anki unable to add a word.*
"""

import os
import sys
import tempfile
from pathlib import Path

from hebrew_editor_dev.dev_anki.data_folder import addon_path, make_data_folder
from hebrew_editor_dev.dev_anki.dev_server import dev_server, load_editor_from
from hebrew_editor_dev.install import install_addon, set_claude_key_from_env
from hebrew_editor_dev.paths import DICTIONARY_INDEX


def main() -> None:
    try:
        if sys.argv[1:] == ["--dev-server"]:
            with dev_server() as url:
                run_in_scratch_folder(url)
        else:
            run_in_scratch_folder()
    except (FileNotFoundError, ChildProcessError) as error:
        sys.exit(str(error))


def run_in_scratch_folder(dev_server_url: str | None = None) -> None:
    # Anki may still be writing a log as it quits, which is no reason to end with a stack trace.
    with tempfile.TemporaryDirectory(
        prefix="hebrew-sandbox-anki-", ignore_cleanup_errors=True
    ) as scratch:
        run_anki(Path(scratch) / "anki", dev_server_url)


def run_anki(data_folder: Path, dev_server_url: str | None) -> None:
    # Anki hands a launch to a copy already running under the same key, which would be my real one.
    # Keyed by the folder, so several can run at once. `aqt` reads this as it is imported.
    os.environ["ANKI_SINGLE_INSTANCE_KEY"] = f"hebrew-card-helper-{data_folder}"
    import aqt

    make_data_folder(data_folder)
    if not DICTIONARY_INDEX.exists():
        print("No dictionary in data/, so this Anki can't look words up. The README says how.")
    install_addon(
        addon_path(data_folder),
        with_build=dev_server_url is None,
        dictionary_index=DICTIONARY_INDEX if DICTIONARY_INDEX.exists() else None,
    )
    if set_claude_key_from_env(data_folder):
        print("Claude is real here, unlike in `pnpm sandbox`: each click bills the key in `.env`.")
    if dev_server_url is not None:
        aqt.gui_hooks.main_window_did_init.append(lambda: load_editor_from(dev_server_url))
    sys.argv = ["anki", "-b", str(data_folder)]
    aqt.run()


if __name__ == "__main__":
    main()
