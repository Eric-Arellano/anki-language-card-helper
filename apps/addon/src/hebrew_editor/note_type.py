"""The deck and note type the editor makes cards for, from `packages/anki/src/note-type.ts`."""

import json
from pathlib import Path
from typing import TypedDict

from .learner_site import STUDYING_PAGE_URL


class Field(TypedDict):
    """A field as Anki's own editor shows it. Each key is Anki's own name for the setting."""

    name: str
    description: str
    rtl: bool
    collapsed: bool


class CardTemplate(TypedDict):
    """A card type's front and back, under Anki's own names for them."""

    name: str
    qfmt: str
    afmt: str


# `note-type.test.ts` writes the JSON from `note-type.ts` and the snapshot beside it, and fails once
# they differ.
_NOTE_TYPE = json.loads((Path(__file__).parent / "note-type.json").read_text(encoding="utf-8"))

DECK: str = _NOTE_TYPE["deck"]
# Where a card type asks the learner to recall the Hebrew, which is harder at every interval than
# recognizing it, so the deck has a retention and daily limits of its own.
WRITING_DECK = f"{DECK}::Writing"
NOTE_TYPE: str = _NOTE_TYPE["noteType"]
TAGS: list[str] = _NOTE_TYPE["tags"]
FIELDS: list[Field] = _NOTE_TYPE["fields"]
FIELD_NAMES = [field["name"] for field in FIELDS]
CARD_TEMPLATES: list[CardTemplate] = _NOTE_TYPE["templates"]
STYLING: str = _NOTE_TYPE["css"]
# The hash of every version of each template and of the Styling, keyed by the file each is
# snapshotted to, such as `Reading.front.html`.
PART_VERSIONS: dict[str, list[str]] = _NOTE_TYPE["versions"]

# The HTML Anki shows above “Study Now”. Anki leaves links without an underline, so this one brings
# its own, and an arrow like the card helper's outside links. `&#xFE0E;` keeps a phone from drawing
# the arrow as an emoji.
DECK_DESCRIPTION = (
    f'<a href="{STUDYING_PAGE_URL}" style="text-decoration: underline">'
    "How to study your deck&nbsp;↗&#xFE0E;</a>"
)
