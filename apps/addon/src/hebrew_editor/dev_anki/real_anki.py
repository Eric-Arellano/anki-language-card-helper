"""The last step of `just install-addon`, which first builds the editor and the index. This copies
them into my real Anki, with the add-on.

*Rejected: a symlink to the checkout, because my Anki would then run half-finished Python, or
another branch's, on my collection at its next start.*
"""

import sys
from pathlib import Path

from hebrew_editor.dev_anki.data_folder import (
    DICTIONARY_INDEX,
    install_addon,
    set_claude_key_from_env,
)
from hebrew_editor.packaging.addon_file import PACKAGE_NAME


def main() -> None:
    from aqt.profiles import ProfileManager

    # Where Anki itself would look, `ANKI_BASE` included.
    install_in(ProfileManager.get_created_base_folder(None))


def install_in(base: Path) -> None:
    """Put the add-on beside the others of the Anki whose data folder is `base`."""
    if not (base / "prefs21.db").is_file():
        sys.exit(f"Anki has never run on {base}. Open Anki once first.")
    # Never a number, as `ADDON_FOLDER` is: this Anki asks AnkiWeb for updates, and would replace
    # the folder with whatever add-on has that number. A release's own name, so installing one
    # replaces this copy.
    addon = base / "addons21" / PACKAGE_NAME
    try:
        install_addon(addon, dictionary_index=DICTIONARY_INDEX)
    except FileNotFoundError as error:
        sys.exit(str(error))
    set_claude_key_from_env(addon)
    print(
        f"Installed the card helper in {addon}.\n"
        "Restart Anki to run it. If only the editor changed, closing the card helper's window and "
        "opening it again is enough."
    )
