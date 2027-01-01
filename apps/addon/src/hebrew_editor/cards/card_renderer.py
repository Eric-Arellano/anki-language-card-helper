"""A card as Anki's reviewer shows it in light mode, for the preview of a word's cards and for the
card screenshots."""

import re
from html import escape
from typing import Literal

from anki.cards import Card
from anki.collection import Collection
from anki.sound import AVTag, TTSTag

Side = Literal["front", "back"]

# Anki's renderer leaves these two for the reviewer to fill in, which is why a card is rendered
# here rather than through `card.question()` alone.
TYPE_ANSWER = re.compile(r"\[\[type:(.+?)\]\]")
PLAY_REFERENCE = re.compile(r"\[anki:play:([qa]):(\d+)\]")

# The play button as Anki's reviewer writes it, without the click that would play the sound.
PLAY_BUTTON = """<a class="replay-button soundLink" href=# draggable="false">
    <svg class="playImage" viewBox="0 0 64 64" version="1.1">
        <circle cx="32" cy="32" r="29" />
        <path d="M56.502,32.301l-37.502,20.101l0.329,-40.804l37.173,20.703Z" />
    </svg>
</a>"""

# The rules of the reviewer's own stylesheet that a card of ours meets, as Anki 26.9 has them.
# The note type's Styling comes after, as in the reviewer.
REVIEWER_CSS = """
body { margin: 20px; overflow-wrap: break-word; }
hr { background-color: #737373; margin: 1em 0; border: none; height: 1px; }
img { max-width: 100%; max-height: 95vh; }
#typeans { width: 100%; box-sizing: border-box; line-height: 1.75; }
code#typeans { white-space: pre-wrap; font-variant-ligatures: none; }
.typeGood { background: #afa; color: #000; }
.typeBad { background: #faa; color: #000; }
.typeMissed { background: #ccc; color: #000; }
.replay-button { text-decoration: none; display: inline-flex; vertical-align: middle; margin: 3px; }
.replay-button svg { width: 40px; height: 40px; }
.replay-button svg circle { fill: #fff; stroke: #414141; }
.replay-button svg path { fill: #414141; }
"""


def render_side(collection: Collection, card: Card, side: Side, *, typed: str | None = None) -> str:
    """The HTML of one side, without its CSS. The back compares the answer with `typed`, what the
    learner typed into the type-answer box, or shows it typed correctly when that is `None`."""
    output = card.render_output()
    text = output.question_text if side == "front" else output.answer_text
    text = _fill_type_answer(collection, card, text, side, typed)
    # As the reviewer does, so a file name with a space or Hebrew in it still loads.
    text = collection.media.escape_media_filenames(text)
    sounds = {"q": output.question_av_tags, "a": output.answer_av_tags}
    return PLAY_REFERENCE.sub(
        lambda reference: _play_button(sounds[reference[1]][int(reference[2])]), text
    )


def _play_button(sound: AVTag) -> str:
    """The play button, naming in `data-says` what the computer voice would read. The site's cards
    speak from it (`apps/docs/src/components/card-speech.ts`)."""
    if not isinstance(sound, TTSTag):
        return PLAY_BUTTON
    return PLAY_BUTTON.replace(">", f' data-says="{escape(sound.field_text)}">', 1)


def _fill_type_answer(
    collection: Collection, card: Card, text: str, side: Side, typed: str | None
) -> str:
    match = TYPE_ANSWER.search(text)
    if match is None:
        return text
    fields = {field["name"]: field for field in card.note_type()["flds"]}
    name = match.group(1)
    if name not in fields:
        raise ValueError(f"the type-answer box asks for a field {name} the note type lacks")
    expected = card.note()[name]
    # The reviewer drops the box when the field is empty.
    if not expected:
        return TYPE_ANSWER.sub("", text)
    font = f"font-family: '{fields[name]['font']}'; font-size: {fields[name]['size']}px"
    if side == "front":
        box = f'<center>\n<input type=text id=typeans style="{font};">\n</center>'
        return TYPE_ANSWER.sub(box, text)
    if typed is None:
        # Anki takes the HTML out of `expected`, but not out of what was typed. Not through
        # `anki.utils`, which works only while Anki's own app has a collection open.
        typed = collection._backend.html_to_text_line(text=expected, preserve_media_filenames=False)
    comparison = collection.compare_answer(expected, typed)
    return TYPE_ANSWER.sub(lambda _: f'<div style="{font}">{comparison}</div>', text)
