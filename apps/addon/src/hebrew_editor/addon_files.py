from dataclasses import dataclass
from pathlib import Path
from typing import Self

from .dictionary import INDEX_FILENAME

# In the add-on's folder. Anki's updates keep this one, by this name, and replace the rest.
USER_FILES_FOLDER = "user_files"
# The built editor.
WEB_FOLDER = "web"


@dataclass(frozen=True)
class AddonFiles:
    """Where the add-on finds what isn't in the collection."""

    user_files: Path
    dictionary_index: Path
    # The learner's folder, which is never written to.
    downloads: Path

    @classmethod
    def in_folder(cls, addon: Path, *, downloads: Path) -> Self:
        """The files of the add-on whose folder is `addon`."""
        return cls(
            user_files=addon / USER_FILES_FOLDER,
            dictionary_index=addon / INDEX_FILENAME,
            downloads=downloads,
        )
