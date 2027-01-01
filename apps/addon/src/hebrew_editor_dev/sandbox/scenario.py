import json
import re
from dataclasses import dataclass, field
from pathlib import Path

from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor.claude.key import KeyCheck
from hebrew_editor_dev.paths import SCENARIOS
from hebrew_editor_dev.sandbox.claude_replies import ClaudeReply, read_reply
from hebrew_editor_dev.sandbox.collection import (
    NoteEdit,
    Renames,
    edit_notes,
    rename,
    seed_notes,
)

# A scenario is `tests/scenarios/<name>.json`. Its `notes` lists `notesInfo` fixtures in
# `tests/fixtures/anki/`, whose notes join the samples. Its `claude` lists the replies from
# `tests/fixtures/claude/` that Claude's requests get, in order. Its `keyCheck` says what comes of
# asking Anthropic about any key, from `KEY_CHECKS`, and is `accepted` by default. Its `forvo` names
# the recordings the Forvo folder holds, each the tone in `tests/fixtures/media/`. Its `edit` types
# into notes' fields, each `{"id": ..., "fields": {...}}`, and its `rename` renames decks, note
# types and the fields of the `Hebrew` note type, each `{"old": "new"}` under `decks`, `noteTypes`
# or `fields`. Both do what a learner may in Anki, to real notes, so a state that needs a learner's
# own typing is reached without a fixture no Anki returned. Its `missingFromAddon` lists what the
# add-on lacks, from `ADDON_PARTS`. Its `isSetUp` is `false` for an Anki that holds nothing of ours,
# not even the samples, which leaves no notes to edit. Its `description` says what state it reaches.

# What a scenario can leave out of the add-on. Most learners run it with no Claude key.
ADDON_PARTS = ("claudeKey", "dictionaryIndex")

KEY_CHECKS: tuple[KeyCheck, ...] = ("accepted", "refused", "unreachable", "unclear")


@dataclass(frozen=True)
class Scenario:
    """What a scenario sets. One that sets nothing is the samples alone."""

    note_fixtures: list[str] = field(default_factory=list)
    edits: list[NoteEdit] = field(default_factory=list)
    renames: Renames = field(default_factory=Renames)
    claude_replies: list[ClaudeReply] = field(default_factory=list)
    key_check: KeyCheck = "accepted"
    forvo_downloads: list[str] = field(default_factory=list)
    is_set_up: bool = True
    has_claude_key: bool = True
    has_dictionary_index: bool = True


SAMPLES_ALONE = Scenario()


def read_scenario(name: str) -> Scenario:
    if not re.fullmatch(r"[a-z0-9-]+", name):
        raise ValueError(f"a scenario's name is lowercase words and dashes, not {name!r}")
    path = SCENARIOS / f"{name}.json"
    if not path.is_file():
        raise ValueError(f"tests/scenarios/ has no scenario {name}")
    return parse_scenario(name, json.loads(path.read_text(encoding="utf-8")))


def parse_scenario(name: str, scenario: object) -> Scenario:
    """Check a scenario's JSON, and read the replies its `claude` names."""
    if not isinstance(scenario, dict):
        raise ValueError(f"scenario {name} is not a JSON object")
    unknown_keys = scenario.keys() - {
        "description",
        "notes",
        "claude",
        "keyCheck",
        "forvo",
        "edit",
        "rename",
        "missingFromAddon",
        "isSetUp",
    }
    if unknown_keys:
        raise ValueError(f"scenario {name} has unknown keys {sorted(unknown_keys)}")
    is_set_up = scenario.get("isSetUp", True)
    if not isinstance(is_set_up, bool):
        raise ValueError(f"isSetUp is true or false, not {is_set_up!r}")
    missing = _missing_from_addon(scenario.get("missingFromAddon", []))
    return Scenario(
        note_fixtures=scenario.get("notes", []),
        edits=[_note_edit(entry) for entry in scenario.get("edit", [])],
        renames=_renames(scenario.get("rename", {})),
        claude_replies=[read_reply(entry) for entry in scenario.get("claude", [])],
        key_check=_key_check(scenario.get("keyCheck", "accepted")),
        forvo_downloads=[_forvo_download(filename) for filename in scenario.get("forvo", [])],
        is_set_up=is_set_up,
        has_claude_key="claudeKey" not in missing,
        has_dictionary_index="dictionaryIndex" not in missing,
    )


def seed_scenario(collection: Collection, scenario: Scenario) -> None:
    """Put the scenario's notes, edits and renames into the collection."""
    for fixture in scenario.note_fixtures:
        seed_notes(collection, fixture)
    # After seeding, so an edit can change a fixture's note. Renames come last, since fixtures and
    # edits name the deck, the note type and its fields as the add-on makes them.
    edit_notes(collection, scenario.edits)
    rename(collection, scenario.renames)


def _note_edit(entry: object) -> NoteEdit:
    if not isinstance(entry, dict) or entry.keys() != {"id", "fields"}:
        raise ValueError(f'an edit is {{"id": ..., "fields": ...}}, not {entry!r}')
    note_id, fields = entry["id"], entry["fields"]
    if not isinstance(note_id, int) or not isinstance(fields, dict):
        raise ValueError(f"an edit's id is a number and its fields an object, not {entry!r}")
    if not all(isinstance(text, str) for pair in fields.items() for text in pair):
        raise ValueError(f"an edit's fields are each a name and its text, not {fields!r}")
    return NoteEdit(NoteId(note_id), fields)


def _renames(entry: object) -> Renames:
    if not isinstance(entry, dict) or not entry.keys() <= {"decks", "noteTypes", "fields"}:
        raise ValueError(f"a rename holds only decks, noteTypes and fields, not {entry!r}")
    for names in entry.values():
        if not isinstance(names, dict) or not all(
            isinstance(name, str) for pair in names.items() for name in pair
        ):
            raise ValueError(f'a rename is {{"old name": "new name"}}, not {names!r}')
    return Renames(
        decks=entry.get("decks", {}),
        note_types=entry.get("noteTypes", {}),
        fields=entry.get("fields", {}),
    )


def _key_check(entry: object) -> KeyCheck:
    for check in KEY_CHECKS:
        if entry == check:
            return check
    raise ValueError(f"keyCheck is one of {KEY_CHECKS}, not {entry!r}")


def _missing_from_addon(entry: object) -> list[str]:
    if not isinstance(entry, list) or not all(part in ADDON_PARTS for part in entry):
        raise ValueError(f"missingFromAddon lists parts from {ADDON_PARTS}, not {entry!r}")
    return entry


def _forvo_download(filename: object) -> str:
    if not isinstance(filename, str) or Path(filename).name != filename:
        raise ValueError(f"a Forvo download is a file name, not {filename!r}")
    return filename
