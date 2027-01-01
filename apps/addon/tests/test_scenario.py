import pytest
from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor_dev.paths import SCENARIOS
from hebrew_editor_dev.sandbox.collection import Renames, saved_notes
from hebrew_editor_dev.sandbox.scenario import (
    SAMPLES_ALONE,
    parse_scenario,
    read_scenario,
    seed_scenario,
)

KELEV = 1751686072898


@pytest.mark.parametrize("name", sorted(path.stem for path in SCENARIOS.glob("*.json")))
def test_each_scenario_in_the_repo_changes_what_it_says(collection: Collection, name: str) -> None:
    scenario = read_scenario(name)
    assert scenario != SAMPLES_ALONE
    before = collection_contents(collection)

    seed_scenario(collection, scenario)

    sets_contents = bool(scenario.note_fixtures or scenario.edits or scenario.renames != Renames())
    assert (collection_contents(collection) != before) == sets_contents


# What a scenario's notes, edits and renames change.
def collection_contents(collection: Collection) -> object:
    return (
        sorted(
            (note_id, collection.get_note(note_id).values())
            for note_id in collection.find_notes("")
        ),
        sorted(deck.name for deck in collection.decks.all_names_and_ids()),
        sorted(
            (note_type["name"], [field["name"] for field in note_type["flds"]])
            for note_type in collection.models.all()
        ),
    )


def test_read_scenario_refuses_a_path() -> None:
    with pytest.raises(ValueError, match="lowercase words and dashes"):
        read_scenario("../scenarios/bayit")


@pytest.mark.parametrize(
    ("scenario", "message"),
    [
        (["notes-info-bayit.json"], "scenario odd is not a JSON object"),
        (
            {"note": ["notes-info-bayit.json"], "notes": []},
            r"scenario odd has unknown keys \['note'\]",
        ),
    ],
)
def test_parse_scenario_refuses_a_scenario_of_another_shape(scenario: object, message: str) -> None:
    with pytest.raises(ValueError, match=message):
        parse_scenario("odd", scenario)


@pytest.mark.parametrize(
    "entry",
    [
        "examples-sefer.json",
        {"reply": "examples-sefer.json"},
        {"status": 200, "reply": "examples-sefer.json", "after": 1},
        {"status": "200", "reply": "examples-sefer.json"},
    ],
)
def test_parse_scenario_refuses_a_claude_reply_of_another_shape(entry: object) -> None:
    with pytest.raises(ValueError, match="a Claude reply"):
        parse_scenario("odd", {"claude": [entry]})


def test_parse_scenario_refuses_an_is_set_up_that_is_not_true_or_false() -> None:
    with pytest.raises(ValueError, match="isSetUp is true or false"):
        parse_scenario("odd", {"isSetUp": "false"})


def test_parse_scenario_refuses_an_unknown_key_check() -> None:
    with pytest.raises(ValueError, match="keyCheck is one of"):
        parse_scenario("odd", {"keyCheck": "revoked"})


@pytest.mark.parametrize(
    "edit",
    [
        "Gender",
        {"fields": {"Gender": "f"}},
        {"id": str(KELEV), "fields": {"Gender": "f"}},
        {"id": KELEV, "fields": ["Gender", "f"]},
        {"id": KELEV, "fields": {"Gender": 1}},
    ],
)
def test_parse_scenario_refuses_an_edit_of_another_shape(edit: object) -> None:
    with pytest.raises(ValueError, match="an edit"):
        parse_scenario("odd", {"edit": [edit]})


@pytest.mark.parametrize(
    "rename",
    [
        ["decks"],
        {"cards": {"Hebrew": "Ivrit"}},
        {"decks": ["Hebrew", "Ivrit"]},
        {"decks": {"Hebrew": 5}},
    ],
)
def test_parse_scenario_refuses_a_rename_of_another_shape(rename: object) -> None:
    with pytest.raises(ValueError, match="a rename"):
        parse_scenario("odd", {"rename": rename})


@pytest.mark.parametrize("filename", ["../pronunciation_he_דג.mp3", 5])
def test_parse_scenario_refuses_a_forvo_download_that_is_not_a_file_name(filename: object) -> None:
    with pytest.raises(ValueError, match="a Forvo download is a file name"):
        parse_scenario("odd", {"forvo": [filename]})


@pytest.mark.parametrize("missing", [{"claudeKey": True}, ["claude"]])
def test_parse_scenario_refuses_an_unknown_addon_part(missing: object) -> None:
    with pytest.raises(ValueError, match="missingFromAddon lists parts from"):
        parse_scenario("odd", {"missingFromAddon": missing})


def test_seed_scenario_edits_a_note_it_seeded_then_renames(collection: Collection) -> None:
    bayit = NoteId(saved_notes("notes-info-bayit.json")[0]["noteId"])
    scenario = parse_scenario(
        "typed-in-and-renamed",
        {
            "notes": ["notes-info-bayit.json"],
            "edit": [{"id": bayit, "fields": {"Comments": "Also a home."}}],
            "rename": {
                "decks": {"Hebrew": "Ivrit"},
                "noteTypes": {"Hebrew": "Ivrit vocabulary"},
                "fields": {"Comments": "Notes"},
            },
        },
    )

    seed_scenario(collection, scenario)

    note = collection.get_note(bayit)
    assert (note["Word"], note["Notes"]) == ("בית", "Also a home.")
    assert "Comments" not in note
    note_type = note.note_type()
    assert note_type is not None and note_type["name"] == "Ivrit vocabulary"
    assert collection.decks.id_for_name("Ivrit") is not None
    assert collection.decks.id_for_name("Hebrew") is None
