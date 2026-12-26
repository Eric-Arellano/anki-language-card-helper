import os
import tempfile
from pathlib import Path


def replace_file(file: Path, text: str) -> None:
    """Make `text` all that `file` holds, readable by the learner's own account alone. On Windows,
    their user folder is what sees to that. A failure leaves the file as it was."""
    file.parent.mkdir(parents=True, exist_ok=True)
    # Written beside it and then swapped in, so the file never holds half the text. `mkstemp` makes
    # a file that only this account may read, before anything is in it.
    descriptor, partial_path = tempfile.mkstemp(dir=file.parent, prefix=file.name)
    partial = Path(partial_path)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as opened:
            opened.write(text)
        partial.replace(file)
    except BaseException:
        # It may hold the learner's Claude key, which removing the key would then leave behind.
        partial.unlink(missing_ok=True)
        raise
