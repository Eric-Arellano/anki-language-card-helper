"""`just upload-dictionary`: put the dictionary that `dictionary-source.json` names in a GitHub
Release of its own, where `release.yml` finds it by the dump's date."""

import gzip
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from hebrew_editor_dev.packaging.dictionary_source import DICTIONARY, DUMP, require_source

NOTES = f"""\
Hebrew entries of English Wiktionary (https://en.wiktionary.org/), by its contributors, under CC \
BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Extracted by \
https://kaikki.org/dictionary/Hebrew/ from the {DUMP} dump."""


def main() -> None:
    try:
        require_source(DICTIONARY)
    except ValueError as error:
        sys.exit(str(error))
    with tempfile.TemporaryDirectory() as temporary:
        compressed = Path(temporary) / f"{DICTIONARY.name}.gz"
        with DICTIONARY.open("rb") as source, gzip.open(compressed, "wb") as target:
            shutil.copyfileobj(source, target)
        # Fails if this dump's release exists, so it never replaces a dictionary a release shipped.
        upload = subprocess.run(upload_command(compressed))
    sys.exit(upload.returncode)


def upload_command(compressed: Path) -> list[str]:
    return [
        *("gh", "release", "create", f"dictionary-{DUMP}", str(compressed)),
        # So the repo's latest release stays the add-on's.
        "--latest=false",
        *("--title", f"Dictionary, {DUMP}"),
        *("--notes", NOTES),
    ]


if __name__ == "__main__":
    main()
