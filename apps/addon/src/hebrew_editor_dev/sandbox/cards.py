from anki.cards import Card
from anki.collection import Collection

from hebrew_editor.cards.card_renderer import REVIEWER_CSS, Side, render_side
from hebrew_editor.note_type import NOTE_TYPE

# Where a card's page finds its pictures and recordings, by name, which the sandbox serves.
MEDIA_PATH = "/sandbox/media/"


def card_page(
    collection: Collection, word: str, card_type: str, side: Side, typed: str = ""
) -> str:
    """A page showing one side of the card of the `Hebrew` note whose `Word` is `word`, with `typed`
    as what the learner typed into its type-answer box."""
    card = _card(collection, word, card_type)
    css = card.render_output().css
    text = render_side(collection, card, side, typed=typed)
    return f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<base href="{MEDIA_PATH}">
<style>{REVIEWER_CSS}</style>
</head>
<body class="card card{card.ord + 1}">
<div id="qa"><style>{css}</style>{text}</div>
</body>
</html>
"""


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
