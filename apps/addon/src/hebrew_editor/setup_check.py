"""Whether Anki can take a word, which the page asks as it opens and an add checks again."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import NotRequired, TypedDict

from anki.collection import Collection
from anki.models import NotetypeDict

from .note_type import DECK, FIELD_NAMES, NOTE_TYPE

MANAGE_NOTE_TYPES = "Tools › Manage Note Types"


@dataclass(frozen=True)
class SetupProblem:
    """What the learner has to change in Anki first."""

    message: str
    # In a developer's words, only for what may be the app's bug.
    details: str | None = None


class ProblemOnPage(TypedDict):
    """`Problem` in `apps/editor/src/lib/problem.ts`."""

    message: str
    details: NotRequired[str]


class AnkiSetup(TypedDict):
    """`AnkiSetup` in `apps/editor/src/lib/api/anki.ts`."""

    fieldOrder: list[str]
    problem: NotRequired[ProblemOnPage]


def read_setup(collection: Collection) -> AnkiSetup:
    problem = find_problem(collection)
    if problem is not None:
        return {"fieldOrder": FIELD_NAMES, "problem": _on_page(problem)}
    note_type = collection.models.by_name(NOTE_TYPE)
    return {"fieldOrder": FIELD_NAMES if note_type is None else field_names(note_type)}


def find_problem(collection: Collection) -> SetupProblem | None:
    if collection.decks.id_for_name(DECK) is None:
        return NO_DECK
    note_type = collection.models.by_name(NOTE_TYPE)
    if note_type is None:
        return NO_NOTE_TYPE
    names = field_names(note_type)
    problem = find_fields_problem(names)
    if problem is not None:
        return problem
    # Anki looks for a duplicate by the first field alone, and refuses a note that leaves it blank.
    return None if names[0] == FIELD_NAMES[0] else WORD_NOT_FIRST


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
        f"Choose “{MANAGE_NOTE_TYPES}”, select “{NOTE_TYPE}” and click “Fields”."
    )
    return SetupProblem(
        " ".join(sentences),
        f"packages/anki/src/note-type.ts and the {NOTE_TYPE} note type disagree on fields "
        f"({'; '.join(mismatches)})",
    )


OTHERWISE = f"Otherwise, import the {DECK} starter deck into Anki."

NO_DECK = SetupProblem(
    f"Anki has no deck named “{DECK}”. If you renamed that deck, rename it “{DECK}” again. "
    f"{OTHERWISE}"
)

NO_NOTE_TYPE = SetupProblem(
    f"Anki has no note type named “{NOTE_TYPE}”. If you renamed that note type, rename it "
    f"“{NOTE_TYPE}” again in “{MANAGE_NOTE_TYPES}”. {OTHERWISE}"
)

WORD_NOT_FIRST = SetupProblem(
    f"Anki's “{NOTE_TYPE}” note type must have “{FIELD_NAMES[0]}” as its first field. Choose "
    f"“{MANAGE_NOTE_TYPES}”, select “{NOTE_TYPE}” and click “Fields”. Then select "
    f"“{FIELD_NAMES[0]}”, click “Reposition” and enter 1. Click “Save” to keep the new order."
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
