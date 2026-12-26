"""The dictionary a release ships, which `dictionary-source.json` names for CI too.

Rejected: CI downloading it from kaikki.org, because a refresh is rare and I download the file to
try it anyway. Rejected: uploading the built index instead, because each change to
`INDEX_SCHEMA_VERSION` would need another upload before the next release.
"""

import hashlib
import json
from datetime import date
from pathlib import Path

from hebrew_editor.dictionary import INDEX_FILENAME
from hebrew_editor.sandbox.collection import REPO_ROOT

DICTIONARY = REPO_ROOT / "data" / "kaikki.org-dictionary-Hebrew.jsonl"

_SOURCE = json.loads((Path(__file__).parent / "dictionary-source.json").read_text(encoding="utf-8"))
# The date of the Wiktionary dump it was extracted from, which the file itself doesn't say.
DUMP = date.fromisoformat(_SOURCE["dump"])


def require_source(dictionary: Path) -> None:
    """Refuse any other dictionary, whose license file would then give the wrong dump."""
    if not dictionary.is_file():
        raise ValueError(f"There is no dictionary at {dictionary}. The README says how to get it.")
    with dictionary.open("rb") as file:
        sha256 = hashlib.file_digest(file, "sha256").hexdigest()
    if sha256 != _SOURCE["sha256"]:
        raise ValueError(
            f"{dictionary} isn't the dictionary from {DUMP} that dictionary-source.json names. "
            f"If you meant to ship it, follow the README's steps for a newer dictionary. "
            f"Its sha256 is {sha256}."
        )


# CC BY-SA asks for the credit, the license, the source and what was changed.
LICENSE = f"""\
{INDEX_FILENAME} is adapted from English Wiktionary, https://en.wiktionary.org/, by Wiktionary's
contributors. Each entry's authors are listed in the history of its page,
https://en.wiktionary.org/wiki/<word>.

It is licensed under the Creative Commons Attribution-ShareAlike 4.0 International License (CC BY-SA
4.0): https://creativecommons.org/licenses/by-sa/4.0/

Source: {DICTIONARY.name}, from https://kaikki.org/dictionary/Hebrew/, which
Wiktextract extracted from Wiktionary's dump of {DUMP}. Wiktextract is described in Tatu Ylonen,
"Wiktextract: Wiktionary as Machine-Readable Structured Data", LREC 2022.

Changes: the entries were converted to an SQLite database. It keeps only part of each entry, such as
its spellings, meanings, root and forms, tidies how some of them are written, and adds keys to look
them up by.

The rest of this add-on is not adapted from Wiktionary. LICENSE covers its code.
web/licenses.md and web/fonts/OFL.txt cover the packages and fonts it includes.
"""
