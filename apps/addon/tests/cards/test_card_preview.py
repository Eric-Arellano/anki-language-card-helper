import json
import tempfile
from collections.abc import Iterator
from http import HTTPStatus
from pathlib import Path

import pytest
from anki.collection import Collection

from hebrew_editor.cards.card_preview import preview_cards
from hebrew_editor.cards.card_renderer import render_side
from hebrew_editor_dev.sandbox.collection import (
    Renames,
    empty_collection,
    note_type_named,
    rename,
)
from hebrew_editor_dev.testing.contract import Ask
from hebrew_editor_dev.testing.set_up import DAG, add, everything_in, put_older_version_in

DAG_CARD_TYPES = ["Reading", "Writing", "Listening", "Tricky form 1"]


@pytest.fixture
def new_learners_collection(tmp_path: Path) -> Iterator[Collection]:
    folder = tmp_path / "new-learner"
    folder.mkdir()
    collection = empty_collection(folder)
    yield collection
    collection.close()


def preview(
    collection: Collection, fields: dict[str, str], card_types: list[str]
) -> dict[str, dict[str, str]]:
    """Each card's sides, by its type."""
    answer = preview_cards(collection, {"fields": fields, "cardTypes": card_types})
    return {
        card["cardType"]: {"front": card["front"], "back": card["back"]} for card in answer["cards"]
    }


def added_cards(collection: Collection, word: str) -> dict[str, dict[str, str]]:
    [note_id] = collection.find_notes(f'"Word:{word}"')
    return {
        str(card.template()["name"]): {
            "front": render_side(collection, card, "front"),
            "back": render_side(collection, card, "back"),
        }
        for card in collection.get_note(note_id).cards()
    }


def media_files(collection: Collection) -> list[str]:
    return sorted(path.name for path in Path(collection.media.dir()).iterdir())


def test_a_preview_shows_each_card_as_it_is_once_added(collection: Collection, ask: Ask) -> None:
    previewed = preview(collection, DAG, DAG_CARD_TYPES)

    assert add(ask).status == HTTPStatus.OK
    assert previewed == added_cards(collection, "דג")


def test_a_preview_shows_an_older_template_as_the_add_updates_it(
    collection: Collection, ask: Ask
) -> None:
    put_older_version_in(collection)

    previewed = preview(collection, DAG, DAG_CARD_TYPES)

    assert add(ask).status == HTTPStatus.OK
    assert previewed == added_cards(collection, "דג")


def test_a_preview_shows_a_template_the_learner_changed(collection: Collection) -> None:
    note_type = note_type_named(collection, "Hebrew")
    note_type["tmpls"][0]["qfmt"] = "<b>{{Word}}</b>"
    note_type["css"] = ".card { color: teal; }"
    collection.models.update_dict(note_type)

    answer = preview_cards(collection, {"fields": DAG, "cardTypes": ["Reading"]})

    assert answer["cards"][0]["front"] == "<b>דג</b>"
    assert answer["css"].endswith(".card { color: teal; }")


def test_a_preview_changes_nothing(collection: Collection) -> None:
    before = (everything_in(collection), media_files(collection), collection.mod)

    preview(collection, DAG | {"Images": '<img src="new dog.jpg">'}, DAG_CARD_TYPES)

    assert (everything_in(collection), media_files(collection), collection.mod) == before


def test_a_first_word_previews_the_same_cards_and_leaves_anki_empty(
    collection: Collection,
    new_learners_collection: Collection,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    temporary = tmp_path / "temporary"
    temporary.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(temporary))
    before = (everything_in(new_learners_collection), media_files(new_learners_collection))
    request = {"fields": DAG, "cardTypes": DAG_CARD_TYPES}

    answer = preview_cards(new_learners_collection, request)

    assert answer == preview_cards(collection, request)
    assert (everything_in(new_learners_collection), media_files(new_learners_collection)) == before
    assert list(temporary.iterdir()) == []


def test_a_preview_holds_only_the_cards_it_names(collection: Collection) -> None:
    assert list(preview(collection, DAG, ["Reading", "Tricky form 1"])) == [
        "Reading",
        "Tricky form 1",
    ]


@pytest.mark.parametrize("answer", ["כלב טוב", "צה&quot;ל", "<b>כלב</b>&nbsp;טוב", "כלב<br>טוב"])
def test_a_writing_cards_back_shows_the_answer_typed_correctly(
    collection: Collection, answer: str
) -> None:
    back = preview(collection, DAG | {"Answer": answer}, ["Writing"])["Writing"]["back"]

    assert "class=typeGood" in back
    assert "class=typeBad" not in back
    assert "class=typeMissed" not in back


def test_a_preview_is_refused_where_an_add_would_be(collection: Collection, ask: Ask) -> None:
    rename(collection, Renames(fields={"Meanings": "English"}))

    body = json.dumps({"fields": DAG, "cardTypes": ["Reading"]}).encode()
    refusal = ask("POST", "/api/anki/card-preview", body)

    assert refusal.status == HTTPStatus.SERVICE_UNAVAILABLE
    assert refusal == add(ask)
