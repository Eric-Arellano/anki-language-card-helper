"""The word in progress, which the page saves as the learner types. Anki destroys the window before
a full sync and as it quits, and its page's own storage doesn't outlive Anki.

What a draft holds is the page's business, in `apps/editor/src/lib/api/draft.ts`.
"""

import json
import logging
from pathlib import Path

from anki.collection import Collection

from .replace_file import replace_file

logger = logging.getLogger(__name__)


def draft_file(private_folder: Path, collection: Collection) -> Path:
    """Where the draft of the collection's profile goes, since each profile is its own learner."""
    # Anki names a profile's folder for the profile, so the name is safe as a file's too.
    return private_folder / "drafts" / f"{Path(collection.path).parent.name}.json"


def read_draft(file: Path) -> object:
    """The draft last written, or `None` when there is none."""
    try:
        return json.loads(file.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    # The learner starts a new word, rather than never seeing the editor open.
    except (OSError, ValueError):
        logger.exception("Failed to read the draft")
        return None


def write_draft(file: Path, draft: object) -> None:
    """Keep `draft` in place of the last one, or keep none when it is `None`."""
    if draft is None:
        file.unlink(missing_ok=True)
        return
    replace_file(file, json.dumps(draft, ensure_ascii=False))
