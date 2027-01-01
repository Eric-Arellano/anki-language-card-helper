"""What Anki makes of the card templates, for the samples."""

import re

from anki.collection import Collection
from anki.notes import NoteId
from anki.sound import TTSTag


def spoken_by_word(collection: Collection) -> dict[str, list[list[str]]]:
    """What each card but a tricky form reads aloud, front and back, as Anki renders it."""
    spoken: dict[str, list[list[str]]] = {}
    for card_id in collection.find_cards('"note:Hebrew" -"card:Tricky form 1"'):
        card = collection.get_card(card_id)
        output = card.render_output()
        tags = [*output.question_av_tags, *output.answer_av_tags]
        assert all(isinstance(tag, TTSTag) for tag in tags)
        spoken.setdefault(card.note()["Word"], []).append(
            [tag.field_text for tag in tags if isinstance(tag, TTSTag)]
        )
    return spoken


def test_the_cards_read_each_word_aloud_and_a_verbs_past_too(collection: Collection) -> None:
    assert spoken_by_word(collection) == {
        "כלב": [["כֶּלֶב"]] * 3,
        "גדול": [["גָּדוֹל"]] * 3,
        "ללכת": [["לָלֶכֶת הָלַךְ"]] * 3,
    }


# As a verb typed in Anki rather than the card helper may be.
def test_the_cards_read_a_verb_without_a_pointed_answer_aloud(collection: Collection) -> None:
    [note_id] = collection.find_notes("Word:ללכת")
    note = collection.get_note(note_id)
    note["Answer pointed"] = ""
    collection.update_note(note)

    assert spoken_by_word(collection)["ללכת"] == [["לָלֶכֶת"]] * 3


def test_a_word_without_niqqud_shows_its_answer_and_has_nothing_to_play(
    collection: Collection,
) -> None:
    [note_id] = collection.find_notes("Word:כלב")
    note = collection.get_note(note_id)
    note["Word pointed"] = ""
    note["Answer pointed"] = ""
    collection.update_note(note)

    rendered = {str(card.template()["name"]): card.render_output() for card in note.cards()}
    for card_type in ["Reading", "Writing"]:
        assert re.search(r'class="answer-pointed"[^>]*>כלב טוב', rendered[card_type].answer_text)
        assert rendered[card_type].answer_av_tags == []
    assert ">כלב</bdi>" in rendered["Tricky form 1"].answer_text


def test_a_tricky_form_names_a_noun_without_its_adjective(collection: Collection) -> None:
    [note_id] = collection.find_notes("Word:כלב")

    assert 'a form of <bdi data-gender="m" lang="he">כֶּלֶב</bdi>' in tricky_form_back(
        collection, note_id
    )


def test_a_tricky_form_names_a_verbs_infinitive_and_past_or_else_its_infinitive(
    collection: Collection,
) -> None:
    [note_id] = collection.find_notes("Word:ללכת")
    verb = collection.get_note(note_id)
    verb["Tricky form 1 prompt"] = "I will go"
    verb["Tricky form 1 answer"] = "אֵלֵךְ"
    collection.update_note(verb)
    assert ">לָלֶכֶת הָלַךְ</bdi>" in tricky_form_back(collection, note_id)

    verb["Answer pointed"] = ""
    collection.update_note(verb)
    assert ">לָלֶכֶת</bdi>" in tricky_form_back(collection, note_id)


def test_only_a_verbs_tricky_form_lists_the_words_other_forms(collection: Collection) -> None:
    [verb_id] = collection.find_notes("Word:ללכת")
    verb = collection.get_note(verb_id)
    verb["Tricky form 1 prompt"] = "I will go"
    verb["Tricky form 1 answer"] = "אֵלֵךְ"
    collection.update_note(verb)
    [noun_id] = collection.find_notes("Word:כלב")

    assert f'<div class="forms">{verb["Forms"]}</div>' in tricky_form_back(collection, verb_id)
    assert 'class="forms"' not in tricky_form_back(collection, noun_id)


def tricky_form_back(collection: Collection, note_id: NoteId) -> str:
    [card] = [
        card
        for card in collection.get_note(note_id).cards()
        if card.template()["name"] == "Tricky form 1"
    ]
    return card.render_output().answer_text
