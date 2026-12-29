"""Making what a learner's first word needs in Anki: the note type, its two decks with their
options, and FSRS. A later add or save makes a deck again if the learner deleted it, and brings the
card templates and the Styling up to date.

A learner who imported a deck already has the note type and the decks, but not always our options,
and never FSRS, which doesn't travel with a deck. So their first add turns FSRS on, and gives our
options to an imported deck that is on Anki's Default preset. Any other preset stays, since we can't
tell whether they chose it.

Nothing else here changes a deck that is already there, and nothing changes a preset that is. In a
note type that is there, it changes only a Deck Override that names no deck, and a template or
Styling that nobody edited.

The learner is never asked about any of it.
*Rejected: a “Set up Anki” button, because it asks a newcomer about things they don't know yet.*
*Rejected: setting up when the window opens, because looking shouldn't change a collection.*
*Rejected: sample words, because the learner would have to delete them.*
*Rejected: a notice before updating a template, because it asks about something the learner may not
understand, and the word the app composes needs the card that shows it.*
*Rejected: an “Add a shared deck” button, because it is a new way to change notes, and a learner can
import a deck without it.*

Every call here is one Undo can take back, and none changes the collection's schema, after which
Anki would ask the learner for a full sync.
"""

import hashlib
from dataclasses import dataclass
from http import HTTPStatus

from anki.collection import Collection
from anki.deck_config_pb2 import DeckConfig
from anki.decks import DEFAULT_DECK_CONF_ID, DeckConfigsForUpdate, DeckId, UpdateDeckConfigs
from anki.models import NotetypeDict

from .api_response import LearnerFacingError
from .note_type import (
    CARD_TEMPLATES,
    DECK,
    DECK_DESCRIPTION,
    FIELDS,
    NOTE_TYPE,
    PART_VERSIONS,
    STYLING,
    WRITING_DECK,
)
from .setup_check import find_problem, has_words
from .study_time import REVIEWS_PER_NEW_CARD, STARTING_LIMITS, DailyLimits

RECOGNITION_CARD_TYPES = ("Reading", "Listening")


@dataclass(frozen=True)
class Preset:
    """A deck's options, where they differ from Anki's defaults."""

    name: str
    desired_retention: float
    limits: DailyLimits


PRESETS = {
    DECK: Preset("Hebrew", desired_retention=0.9, limits=STARTING_LIMITS[DECK]),
    # 85% makes the gaps between reviews nearly twice as long as 90% does.
    WRITING_DECK: Preset(
        "Hebrew Writing", desired_retention=0.85, limits=STARTING_LIMITS[WRITING_DECK]
    ),
}


def set_up(collection: Collection, undo_name: str, *, is_first_add: bool) -> int | None:
    """Make or update what the coming write needs. Returns the Undo entry that holds it, named
    `undo_name`, for the write to join, or `None` when there was nothing to do."""
    problem = find_problem(collection)
    if problem is not None:
        raise LearnerFacingError(HTTPStatus.SERVICE_UNAVAILABLE, problem.message)
    note_type = collection.models.by_name(NOTE_TYPE)
    updated = None if note_type is None else _with_current_text(note_type)
    needs_decks = (
        updated is None
        or not has_words(collection)
        or bool(_templates_with_lost_deck(collection, updated))
    )
    is_first_add_after_import = is_first_add and has_words(collection)
    decks_to_repair = _our_decks_on_default(collection) if is_first_add_after_import else {}
    turns_on_fsrs = (needs_decks or is_first_add_after_import) and _can_turn_on_fsrs(collection)
    if not (needs_decks or decks_to_repair or turns_on_fsrs) and updated == note_type:
        return None

    undo_entry = collection.add_custom_undo_entry(undo_name)
    for name, deck_id in decks_to_repair.items():
        _give_preset(collection, deck_id, PRESETS[name], keeps_limits=True)
    if needs_decks:
        deck_id_by_card_type = _find_or_make_decks(collection)
        if updated is None:
            _make_note_type(collection, deck_id_by_card_type)
        else:
            for template in _templates_with_lost_deck(collection, updated):
                template["did"] = deck_id_by_card_type[template["name"]]
    if turns_on_fsrs:
        _turn_on_fsrs(collection)
    # In one step, since a new front can make cards, which need the repaired overrides.
    if updated is not None and updated != note_type:
        collection.models.update_dict(updated)
    collection.merge_undo_entries(undo_entry)
    return undo_entry


def _find_or_make_decks(collection: Collection) -> dict[str, DeckId]:
    """The deck each of our card types goes in."""
    deck_id = _find_or_make_deck(collection, DECK, description=DECK_DESCRIPTION)
    writing_deck_id = _find_or_make_deck(collection, WRITING_DECK)
    return {
        template["name"]: deck_id if template["name"] in RECOGNITION_CARD_TYPES else writing_deck_id
        for template in CARD_TEMPLATES
    }


def _find_or_make_deck(collection: Collection, name: str, description: str = "") -> DeckId:
    existing_id = collection.decks.id_for_name(name)
    if existing_id is not None:
        return existing_id
    deck = collection.decks.new_deck()
    deck.name = name
    deck.normal.description = description
    # Anki would fold the deck, and hide the subdeck in it from the learner.
    deck.common.study_collapsed = False
    deck_id = DeckId(collection.decks.add_deck(deck).id)
    _give_preset(collection, deck_id, PRESETS[name])
    return deck_id


def _our_decks_on_default(collection: Collection) -> dict[str, DeckId]:
    """Our decks on Anki's Default preset, by name. None when the learner's own cards share them,
    since those would change too."""
    if collection.find_cards(f'"deck:{DECK}" -"note:{NOTE_TYPE}"'):
        return {}
    ids = {name: collection.decks.id_for_name(name) for name in PRESETS}
    return {
        name: deck_id
        for name, deck_id in ids.items()
        if deck_id is not None
        # A filtered deck has no preset.
        and not collection.decks.is_filtered(deck_id)
        and collection.decks.config_dict_for_deck_id(deck_id)["id"] == DEFAULT_DECK_CONF_ID
    }


def _give_preset(
    collection: Collection, deck_id: DeckId, preset: Preset, *, keeps_limits: bool = False
) -> None:
    """Put the deck on the preset, made first if there is none. With `keeps_limits`, a new preset
    has the daily limits that the learner changed in the deck's present one."""
    options = collection.decks.get_deck_configs_for_update(deck_id)
    config = next(
        (entry.config for entry in options.all_config if entry.config.name == preset.name), None
    )
    if config is None:
        config = options.defaults
        anki_limits = _limits_of(config)
        # What has Anki add it.
        config.id = 0
        config.name = preset.name
        config.config.desired_retention = preset.desired_retention
        limits = (
            _keep_changed_limits(_limits_of(_config_in_use(options)), anki_limits, preset.limits)
            if keeps_limits
            else preset.limits
        )
        config.config.new_per_day = limits.new_cards
        config.config.reviews_per_day = limits.reviews
        # So a new word brings one card on its first day, and the others on later days.
        config.config.bury_new = True
        config.config.bury_reviews = True
    _update_options(collection, deck_id, options, config, fsrs=options.fsrs)


def _keep_changed_limits(
    in_use: DailyLimits, anki_limits: DailyLimits, ours: DailyLimits
) -> DailyLimits:
    """Our limits, except where the learner changed Anki's."""
    new_cards = ours.new_cards if in_use.new_cards == anki_limits.new_cards else in_use.new_cards
    return DailyLimits(
        new_cards,
        # Enough for the new cards, which Anki would otherwise hold back, and never none.
        reviews=max(new_cards * REVIEWS_PER_NEW_CARD, ours.reviews)
        if in_use.reviews == anki_limits.reviews
        else in_use.reviews,
    )


def _limits_of(config: DeckConfig) -> DailyLimits:
    return DailyLimits(config.config.new_per_day, config.config.reviews_per_day)


def _config_in_use(options: DeckConfigsForUpdate) -> DeckConfig:
    return next(
        entry.config
        for entry in options.all_config
        if entry.config.id == options.current_deck.config_id
    )


def _update_options(
    collection: Collection,
    deck_id: DeckId,
    options: DeckConfigsForUpdate,
    config: DeckConfig,
    *,
    fsrs: bool,
) -> None:
    # What the Options window calls. `decks.add_config` would clear the learner's Undo history.
    collection.decks.update_deck_configs(
        UpdateDeckConfigs(
            target_deck_id=deck_id,
            configs=[config],
            # The rest belongs to the whole collection, and goes back as it was.
            card_state_customizer=options.card_state_customizer,
            limits=options.current_deck.limits,
            new_cards_ignore_review_limit=options.new_cards_ignore_review_limit,
            apply_all_parent_limits=options.apply_all_parent_limits,
            fsrs=fsrs,
            fsrs_health_check=options.fsrs_health_check,
        )
    )


def _make_note_type(collection: Collection, deck_id_by_card_type: dict[str, DeckId]) -> None:
    models = collection.models
    note_type = models.new(NOTE_TYPE)
    note_type["flds"] = [models.new_field(field["name"]) | field for field in FIELDS]
    note_type["tmpls"] = [
        models.new_template(template["name"])
        | template
        # Anki's list of cards shows the word for each one, rather than its whole front.
        | {"bqfmt": "{{Word}}", "did": deck_id_by_card_type[template["name"]]}
        for template in CARD_TEMPLATES
    ]
    note_type["css"] = STYLING
    models.add_dict(note_type)


def _with_current_text(note_type: NotetypeDict) -> NotetypeDict:
    """A copy of the note type, with each template and the Styling up to date."""
    ours = {template["name"]: template for template in CARD_TEMPLATES}

    def with_current_sides(template: dict) -> dict:
        name = template["name"]
        # A card type the learner added or renamed.
        if name not in ours:
            return dict(template)
        return template | {
            "qfmt": _current_text(f"{name}.front.html", template["qfmt"], ours[name]["qfmt"]),
            "afmt": _current_text(f"{name}.back.html", template["afmt"], ours[name]["afmt"]),
        }

    return note_type | {
        "tmpls": [with_current_sides(template) for template in note_type["tmpls"]],
        "css": _current_text("styling.css", note_type["css"], STYLING),
    }


def _current_text(part: str, in_anki: str, current: str) -> str:
    """The current text, unless Anki's matches no version we recorded. Someone edited that one, or
    it came from a newer card helper, so it stays."""
    return current if hash_part(in_anki) in PART_VERSIONS[part] else in_anki


def hash_part(text: str) -> str:
    """As `hashPart` in `packages/anki/src/note-type-snapshot.ts` does, which made the versions."""
    return hashlib.sha256(text.replace("\r\n", "\n").encode()).hexdigest()


def _templates_with_lost_deck(collection: Collection, note_type: NotetypeDict) -> list[dict]:
    """Our card types whose Deck Override names no deck. It names one by its ID, so deleting the
    deck or importing the note type can leave it naming nothing, and Anki would put the card in
    Default. A card type with no override, or another deck's, was set that way."""
    ours = {template["name"] for template in CARD_TEMPLATES}
    return [
        template
        for template in note_type["tmpls"]
        if template["name"] in ours
        and template["did"] is not None
        and not collection.decks.have(DeckId(template["did"]))
    ]


def _can_turn_on_fsrs(collection: Collection) -> bool:
    """Whether the learner never chose a scheduler, and has studied no cards but ours."""
    if collection.get_config("fsrs") is not None:
        return False
    assert collection.db is not None
    # A review of a deleted card counts as someone else's, since nothing says whose it was.
    return not collection.db.scalar(
        """select exists(select 1 from revlog where cid not in (
            select cards.id from cards join notes on notes.id = cards.nid where notes.mid = ?))""",
        collection.models.id_for_name(NOTE_TYPE) or 0,
    )


def _turn_on_fsrs(collection: Collection) -> None:
    """Turn on Anki's newer scheduler as the Options window does, which also works out the memory of
    each card already studied. Due dates stay."""
    deck_id = collection.decks.id_for_name(DECK)
    assert deck_id is not None
    options = collection.decks.get_deck_configs_for_update(deck_id)
    _update_options(collection, deck_id, options, _config_in_use(options), fsrs=True)
