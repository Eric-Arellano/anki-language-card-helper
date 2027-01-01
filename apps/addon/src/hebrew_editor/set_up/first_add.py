"""Whether the learner has added a word with the card helper, which the page helps them with until
they do. A deck they imported doesn't count, since they have still never made a card.

Anki's own config holds the answer, so it syncs to the learner's other computers, and an exported
deck leaves it out.

*Rejected: the first time the window opens, because a learner who looks around and comes back later
would have lost the help.*
*Rejected: a cookie or `localStorage`, because it lives in one browser, not with the learner.*
"""

from anki.collection import Collection

CONFIG_KEY = "hebrewCardHelperHasAddedWord"


def has_added_word(collection: Collection) -> bool:
    return collection.get_config(CONFIG_KEY, False) is True


def note_added_word(collection: Collection) -> None:
    collection.set_config(CONFIG_KEY, True, undoable=True)
