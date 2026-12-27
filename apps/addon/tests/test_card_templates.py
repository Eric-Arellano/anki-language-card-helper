"""What Anki makes of the card templates, for the samples."""

import re

from anki.collection import Collection
from anki.sound import TTSTag


def card_types_by_deck(collection: Collection) -> dict[str, list[str]]:
    by_deck: dict[str, list[str]] = {}
    for card_id in collection.find_cards('"note:Hebrew"'):
        card = collection.get_card(card_id)
        by_deck.setdefault(collection.decks.name(card.did), []).append(str(card.template()["name"]))
    return {deck: sorted(card_types) for deck, card_types in by_deck.items()}


def test_each_word_gets_a_listening_card_without_a_recording(
    collection: Collection,
) -> None:
    assert card_types_by_deck(collection) == {
        "Hebrew": ["Listening"] * 3 + ["Reading"] * 3,
        "Hebrew::Writing": ["Variant 1"] + ["Writing"] * 3,
    }


def spoken_by_word(collection: Collection) -> dict[str, list[list[str]]]:
    """What each card but a variant reads aloud, front and back, as Anki renders it."""
    spoken: dict[str, list[list[str]]] = {}
    for card_id in collection.find_cards('"note:Hebrew" -"card:Variant 1"'):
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
    assert "כלב</bdi>" in rendered["Variant 1"].answer_text
