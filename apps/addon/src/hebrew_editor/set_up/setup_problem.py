"""Whether Anki can take a word, which the page asks as it opens and an add checks again. Before the
first word, a missing note type or deck is no problem, since `set_up.py` makes it."""

from collections.abc import Sequence
from dataclasses import dataclass
from http import HTTPStatus
from typing import NotRequired, TypedDict

from anki.collection import Collection
from anki.decks import DeckDict
from anki.models import NotetypeDict

from ..api_response import LearnerFacingError
from ..note_type import DECK, FIELD_NAMES, NOTE_TYPE, WRITING_DECK
from .first_add import has_added_word

MANAGE_NOTE_TYPES = "Tools › Manage Note Types"


@dataclass(frozen=True)
class SetupProblem:
    """What the learner has to change in Anki first."""

    message: str
    # In a developer's words, only for what may be the app's bug.
    details: str | None = None


def refuse_problem(problem: SetupProblem | None) -> None:
    if problem is not None:
        raise LearnerFacingError(HTTPStatus.SERVICE_UNAVAILABLE, problem.message)


class ProblemOnPage(TypedDict):
    """`Problem` in `apps/editor/src/lib/problem.ts`."""

    message: str
    details: NotRequired[str]


class AnkiSetup(TypedDict):
    """`AnkiSetup` in `apps/editor/src/lib/api/anki/setup.ts`."""

    # Whether the next add makes the deck, which the page says before the learner clicks.
    makesDeck: bool
    # Whether the learner has added a word here, before which the page shows a new learner's help.
    hasAddedWord: bool
    problem: NotRequired[ProblemOnPage]


def read_setup(collection: Collection) -> AnkiSetup:
    problem = find_problem(collection)
    if problem is not None:
        return {
            "makesDeck": False,
            "hasAddedWord": has_added_word(collection),
            "problem": _on_page(problem),
        }
    return {
        "makesDeck": collection.decks.id_for_name(DECK) is None,
        "hasAddedWord": has_added_word(collection),
    }


def find_problem(collection: Collection) -> SetupProblem | None:
    note_type = collection.models.by_name(NOTE_TYPE)
    if note_type is None:
        renamed = next(filter(has_our_fields, collection.models.all()), None)
        if renamed is not None:
            return _renamed_note_type(renamed["name"])
    elif not has_our_fields(note_type):
        return THEIR_NOTE_TYPE
    elif note_type["name"] != NOTE_TYPE:
        # Anki finds “hebrew” too, but `writes.py` then wouldn't know the word it added.
        return _renamed_note_type(note_type["name"])
    else:
        names = field_names(note_type)
        problem = find_fields_problem(names)
        if problem is not None:
            return problem
        # Anki looks for a duplicate by the first field alone, and refuses a note that leaves it
        # blank.
        if names[0] != FIELD_NAMES[0]:
            return WORD_NOT_FIRST

    deck_id = collection.decks.id_for_name(DECK)
    # Which takes no new words and no subdeck, even while it is empty.
    if deck_id is not None and collection.decks.is_filtered(deck_id):
        return THEIR_DECK
    if has_words(collection):
        return RENAMED_DECK if deck_id is None else None
    # With no words yet, whatever the deck holds is the learner's own. Ours would mix with their
    # cards, and share their daily limits.
    # *Rejected: adding to their deck, because it also gains a subdeck they didn't ask for.*
    # *Rejected: a deck name of the learner's choice, because the site couldn't name the deck.*
    if deck_id is not None and collection.decks.card_count(deck_id, include_subdecks=True) > 0:
        return THEIR_DECK
    return None


def has_words(collection: Collection) -> bool:
    note_type = collection.models.by_name(NOTE_TYPE)
    return note_type is not None and collection.models.use_count(note_type) > 0


def our_decks(collection: Collection) -> dict[str, DeckDict]:
    """Our decks, by name. Empty when “Hebrew” is a deck of the learner's own."""
    if find_problem(collection) is not None or not has_words(collection):
        return {}
    decks = {name: collection.decks.by_name(name) for name in (DECK, WRITING_DECK)}
    return {
        name: deck
        for name, deck in decks.items()
        # The learner may have deleted “Writing”. A filtered deck has no options.
        if deck is not None and not collection.decks.is_filtered(deck["id"])
    }


def field_names(note_type: NotetypeDict) -> list[str]:
    return [field["name"] for field in note_type["flds"]]


def find_fields_problem(live_names: Sequence[str]) -> SetupProblem | None:
    missing = [name for name in FIELD_NAMES if name not in live_names]
    unexpected = [name for name in live_names if name not in FIELD_NAMES]
    if not missing and not unexpected:
        return None

    note_type = f"Anki's “{NOTE_TYPE}” note type"
    sentences = []
    mismatches = []
    if missing:
        sentences.append(f"{note_type} has no {_fields_named(missing)}.")
        mismatches.append(f"missing from Anki: {', '.join(missing)}")
    if unexpected:
        subject = "It also" if missing else note_type
        article = "a " if len(unexpected) == 1 else ""
        sentences.append(
            f"{subject} has {article}{_fields_named(unexpected)} that the card helper doesn't know."
        )
        mismatches.append(f"not in note-type.ts: {', '.join(unexpected)}")
    sentences.append(
        "If you renamed a field, rename that field back in Anki. "
        f"Choose “{MANAGE_NOTE_TYPES}”, select “{NOTE_TYPE}”, and click “Fields”."
    )
    return SetupProblem(
        " ".join(sentences),
        f"packages/anki/src/note-type.ts and the {NOTE_TYPE} note type disagree on fields "
        f"({'; '.join(mismatches)})",
    )


THEIR_NOTE_TYPE = SetupProblem(
    f"You already have a note type named “{NOTE_TYPE}” in Anki. The card helper makes its own note "
    f"type with that name, so rename yours. Choose “{MANAGE_NOTE_TYPES}”, select “{NOTE_TYPE}”, "
    "and click “Rename”. Your cards stay the same."
)

THEIR_DECK = SetupProblem(
    f"You already have a deck named “{DECK}” in Anki. The card helper makes its own deck with that "
    "name, so rename yours. Click the gear beside your deck, and choose “Rename”. Your cards and "
    "your progress stay the same."
)

RENAMED_DECK = SetupProblem(
    f"Anki has no deck named “{DECK}”. If you renamed that deck, rename it “{DECK}” again. "
    f"Otherwise, click “Create Deck” in Anki, and name the new deck “{DECK}”."
)


def _renamed_note_type(name: str) -> SetupProblem:
    return SetupProblem(
        f"Anki's “{NOTE_TYPE}” note type is now named “{name}”. The card helper finds your words "
        f"only under the name “{NOTE_TYPE}”. Choose “{MANAGE_NOTE_TYPES}”, select “{name}”, "
        f"click “Rename”, and enter “{NOTE_TYPE}”."
    )


def has_our_fields(note_type: NotetypeDict) -> bool:
    # Most of them, since the learner may have renamed one. No other note type comes close.
    ours = set(FIELD_NAMES).intersection(field_names(note_type))
    return len(ours) > len(FIELD_NAMES) / 2


WORD_NOT_FIRST = SetupProblem(
    f"Anki's “{NOTE_TYPE}” note type must have “{FIELD_NAMES[0]}” as its first field. Choose "
    f"“{MANAGE_NOTE_TYPES}”, select “{NOTE_TYPE}”, and click “Fields”. Then select "
    f"“{FIELD_NAMES[0]}”, click “Reposition”, and enter 1. Click “Save” to keep the new order."
)


def _on_page(problem: SetupProblem) -> ProblemOnPage:
    if problem.details is None:
        return {"message": problem.message}
    # Named only here, since the page shows that link beside the details.
    return {
        "message": f"{problem.message} If you didn't rename a field, click “Get help”.",
        "details": problem.details,
    }


def _fields_named(names: list[str]) -> str:
    quoted = [f"“{name}”" for name in names]
    match quoted:
        case [name]:
            return f"field named {name}"
        case [first, second]:
            return f"fields named {first} and {second}"
        case [*others, last]:
            return f"fields named {', '.join(others)}, and {last}"
    raise ValueError("no names to list")
