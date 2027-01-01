import re
from html import escape
from typing import Literal

from anki.cards import Card
from anki.collection import Collection
from anki.sound import AVTag, TTSTag

from hebrew_editor.note_type import NOTE_TYPE

Side = Literal["front", "back"]

# Where a card's page finds its pictures and recordings, by name, which the sandbox serves.
MEDIA_PATH = "/sandbox/media/"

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


def card_page(
    collection: Collection, word: str, card_type: str, side: Side, typed: str = ""
) -> str:
    """A page showing one side of the card of the `Hebrew` note whose `Word` is `word`, as Anki's
    reviewer does in light mode, with `typed` as what the learner typed into its type-answer box."""
    card = _card(collection, word, card_type)
    output = card.render_output()
    text = output.question_text if side == "front" else output.answer_text
    text = _fill_type_answer(collection, card, text, side, typed)
    # As the reviewer does, so a file name with a space or Hebrew in it still loads.
    text = collection.media.escape_media_filenames(text)
    sounds = {"q": output.question_av_tags, "a": output.answer_av_tags}
    text = PLAY_REFERENCE.sub(
        lambda reference: _play_button(sounds[reference[1]][int(reference[2])]), text
    )
    return f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<base href="{MEDIA_PATH}">
<style>{REVIEWER_CSS}</style>
</head>
<body class="card card{card.ord + 1}">
<div id="qa"><style>{output.css}</style>{text}</div>
</body>
</html>
"""


def _play_button(sound: AVTag) -> str:
    """The play button, naming in `data-says` what the computer voice would read. The site's cards
    speak from it (`apps/docs/src/components/card-speech.ts`)."""
    if not isinstance(sound, TTSTag):
        return PLAY_BUTTON
    return PLAY_BUTTON.replace(">", f' data-says="{escape(sound.field_text)}">', 1)


# By its word, since a note added in the sandbox gets a new ID each time.
def _card(collection: Collection, word: str, card_type: str) -> Card:
    notes = [
        note
        for note in map(collection.get_note, collection.find_notes(f'"note:{NOTE_TYPE}"'))
        if note["Word"] == word
    ]
    if len(notes) != 1:
        raise ValueError(f"the collection has {len(notes)} notes of {word}, not one")
    for card in notes[0].cards():
        if card.template()["name"] == card_type:
            return card
    # Anki makes no card of a type whose front would be empty, such as a tricky form the note leaves
    # blank.
    raise ValueError(f"{word} has no {card_type} card")


def _fill_type_answer(collection: Collection, card: Card, text: str, side: Side, typed: str) -> str:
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
    comparison = collection.compare_answer(expected, typed)
    return TYPE_ANSWER.sub(lambda _: f'<div style="{font}">{comparison}</div>', text)
