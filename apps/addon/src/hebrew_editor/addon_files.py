from dataclasses import dataclass
from pathlib import Path
from typing import Self

from .dictionary import INDEX_FILENAME

# The built editor.
WEB_FOLDER = "web"


def private_folder_in(anki_data: Path) -> Path:
    """Where the learner's Claude key and words in progress go, beside Anki's profiles.

    *Rejected: the add-on's `user_files/`, because Anki's web server serves any file in the add-ons
    folder to a script on a card, once any add-on exports a pattern that matches `..`.*
    """
    # Renaming it would lose the key and the words of everyone who has the add-on.
    return anki_data / "hebrew_card_helper"


@dataclass(frozen=True)
class AddonFiles:
    """Where the add-on finds what isn't in the collection."""

    private_folder: Path
    dictionary_index: Path
    # The learner's folder, which is never written to.
    downloads: Path

    @classmethod
    def in_folder(cls, addon: Path, *, private_folder: Path, downloads: Path) -> Self:
        """The files of the add-on whose folder is `addon`."""
        return cls(
            private_folder=private_folder,
            dictionary_index=addon / INDEX_FILENAME,
            downloads=downloads,
        )
