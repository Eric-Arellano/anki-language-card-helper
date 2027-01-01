"""How a deck gets its options in Anki: a preset, daily limits, and FSRS. `set_up.py` and
`study_time.py` decide which options, and when."""

from dataclasses import dataclass

from anki.collection import Collection
from anki.deck_config_pb2 import DeckConfig
from anki.decks import DeckConfigsForUpdate, DeckDict, DeckId, UpdateDeckConfigs

from ..note_type import DECK

# The least that Anki advises. Anki shows no new cards on a day that reaches the review limit, so
# after a week away, a learner catches up before they meet new cards.
# *Rejected: no limit on reviews, because a backlog is what makes people quit, and because 5 new
# cards a day would take 14 minutes by the end of a year.*
REVIEWS_PER_NEW_CARD = 10


@dataclass(frozen=True)
class DailyLimits:
    new_cards: int
    reviews: int


@dataclass(frozen=True)
class Preset:
    """A deck's options, where they differ from Anki's defaults."""

    name: str
    desired_retention: float
    limits: DailyLimits


def give_preset(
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
        # “Ascending position” in Anki. Its default, “Deck”, takes a day's new cards from “Hebrew”
        # before it looks in “Writing” inside it, so a learner who adds many words at once would
        # wait weeks for a Writing card.
        # *Rejected: random notes, because a word typed for this week's class could wait behind
        # older ones by chance.*
        config.config.new_card_gather_priority = (
            DeckConfig.Config.NEW_CARD_GATHER_PRIORITY_LOWEST_POSITION
        )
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


def turn_on_fsrs(collection: Collection) -> None:
    """Turn on Anki's newer scheduler as the Options window does, which also works out the memory of
    each card already studied. Due dates stay."""
    deck_id = collection.decks.id_for_name(DECK)
    assert deck_id is not None
    options = collection.decks.get_deck_configs_for_update(deck_id)
    _update_options(collection, deck_id, options, _config_in_use(options), fsrs=True)


def limits_in_use(collection: Collection, deck: DeckDict) -> DailyLimits:
    """The deck's limits on an ordinary day: its own, or else its preset's."""
    preset = collection.decks.config_dict_for_deck_id(deck["id"])
    new_cards, reviews = deck["newLimit"], deck["reviewLimit"]
    return DailyLimits(
        new_cards=preset["new"]["perDay"] if new_cards is None else new_cards,
        reviews=preset["rev"]["perDay"] if reviews is None else reviews,
    )


def set_own_limits(collection: Collection, deck: DeckDict, limits: DailyLimits) -> None:
    """Limits for “Today only” stay, since they end by themselves."""
    collection.decks.update_dict(
        deck | {"newLimit": limits.new_cards, "reviewLimit": limits.reviews}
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
