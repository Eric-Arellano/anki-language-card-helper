import pytest
from anki.collection import Collection
from anki.notes import NoteId

from hebrew_editor.cards.card_renderer import PLAY_BUTTON
from hebrew_editor_dev.sandbox.cards import card_page
from hebrew_editor_dev.sandbox.collection import NoteEdit, edit_notes, seed_notes

# The sample כלב, whose Answer is כלב טוב.
KELEV_ID = NoteId(1751686072898)


def test_card_page_styles_the_card_as_the_reviewer_does(collection: Collection) -> None:
    page = card_page(collection, "כלב", "Writing", "front")

    assert '<body class="card card2">' in page
    note_type = collection.models.by_name("Hebrew")
    assert note_type is not None
    assert note_type["css"] in page


def test_card_page_keeps_the_meaning_for_the_back(collection: Collection) -> None:
    meanings = collection.get_note(KELEV_ID)["Meanings"]
    assert meanings

    assert meanings not in card_page(collection, "כלב", "Reading", "front")
    assert meanings in card_page(collection, "כלב", "Reading", "back")


def test_card_page_gives_the_front_a_box_to_type_into(collection: Collection) -> None:
    page = card_page(collection, "כלב", "Writing", "front")

    assert "<input type=text id=typeans style=\"font-family: 'Arial'; font-size: 20px;\">" in page
    assert "[[type:" not in page


def test_card_page_compares_what_was_typed_on_the_back(collection: Collection) -> None:
    page = card_page(collection, "כלב", "Writing", "back", typed="כלב טובה")

    assert (
        "<code id=typeans><span class=typeGood>כלב טוב</span><span class=typeBad>ה</span><br>"
        "<span id=typearrow>&darr;</span><br><span class=typeGood>כלב טוב</span></code>"
    ) in page


def test_card_page_drops_the_box_when_the_answer_is_empty(collection: Collection) -> None:
    note = collection.get_note(KELEV_ID)
    note["Answer"] = ""
    collection.update_note(note)

    assert "id=typeans" not in card_page(collection, "כלב", "Writing", "front")


def test_card_page_turns_a_recording_into_a_play_button(collection: Collection) -> None:
    seed_notes(collection, "notes-info-ima.json")

    page = card_page(collection, "אמא", "Listening", "front")

    assert PLAY_BUTTON in page
    assert "[anki:play" not in page


def test_card_page_names_what_the_computer_voice_says(collection: Collection) -> None:
    page = card_page(collection, "ללכת", "Listening", "front")

    assert 'draggable="false" data-says="לָלֶכֶת הָלַךְ">' in page
    assert "[anki:play" not in page


def test_card_page_escapes_what_the_computer_voice_says(collection: Collection) -> None:
    edit_notes(collection, [NoteEdit(KELEV_ID, {"Word pointed": 'צַהַ"ל'})])

    page = card_page(collection, "כלב", "Listening", "front")

    assert 'data-says="צַהַ&quot;ל">' in page


def test_card_page_escapes_a_picture_name_with_a_space(collection: Collection) -> None:
    edit_notes(collection, [NoteEdit(KELEV_ID, {"Images": '<img src="my dog.jpg">'})])

    assert 'src="my%20dog.jpg"' in card_page(collection, "כלב", "Writing", "front")


def test_card_page_points_pictures_at_the_media_route(collection: Collection) -> None:
    seed_notes(collection, "notes-info-ima.json")

    page = card_page(collection, "אמא", "Writing", "front")

    assert '<base href="/sandbox/media/">' in page
    assert 'src="paste-73a276540e531d93cb30fa37ffb987806073d30a.jpg"' in page


def test_card_page_refuses_a_card_anki_never_made(collection: Collection) -> None:
    with pytest.raises(ValueError, match="גדול has no Tricky form 1 card"):
        card_page(collection, "גדול", "Tricky form 1", "front")


def test_card_page_refuses_a_word_that_is_not_one_note(collection: Collection) -> None:
    seed_notes(collection, "notes-info-ima.json")
    note = collection.get_note(KELEV_ID)
    note["Word"] = "אמא"
    collection.update_note(note)

    with pytest.raises(ValueError, match="the collection has 2 notes of אמא, not one"):
        card_page(collection, "אמא", "Reading", "front")
