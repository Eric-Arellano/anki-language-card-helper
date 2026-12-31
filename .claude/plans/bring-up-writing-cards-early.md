# Bring up Writing cards from the second day

## Context

A new learner gets no Writing cards while enough new Reading and Listening cards wait. `/he/study-settings/` promises
otherwise: “Only 1 or 2 of each day's new cards are Writing cards”.

The “Hebrew” preset that `set_up.py` makes leaves Anki's “New card gather order” on “Deck”, Anki's default. Anki then fills the
day's new cards from “Hebrew” itself before it looks in “Writing”, the deck inside it. Anki's own help says so: “If the daily
limit of the selected deck is reached, gathering can stop before all subdecks have been checked.” So the more words a
learner adds at once, the longer Writing waits.

### What was established

Simulated on 2026-12-31 in throwaway collections on Anki 26.09.5, with 40 words added on day 1 and every card answered right.
“Ascending position” takes the oldest words first, from both decks:

| Study time | First Writing card, “Deck” | “Ascending position” | Writing cards by day 14, “Deck” | “Ascending position” |
| --- | --- | --- | --- | --- |
| 5 minutes | Day 27 | Day 2 | 0 | 13 |
| 10 minutes | Day 17 | Day 2 | 0 | 13 |
| 15 minutes | Day 11 | Day 2 | 8 | 26 |
| 20 minutes | Day 9 | Day 2 | 12 | 26 |

- **Day 2 is the earliest it can be**, because Anki shows one card of a word a day, and a word's Reading card comes first.
- **Only the “Hebrew” preset matters.** Changing “Hebrew Writing” alone changed nothing, because the learner studies “Hebrew”.
- **New words come up a little slower**, since Writing takes its share. At 10 minutes, the last of the 40 words came up on
  day 19 instead of day 15.
- **My own “Hebrew” preset already has “Ascending position”**, so I never saw this.

## Decisions

- **Our preset gathers new cards by “Ascending position”.** *Rejected: random notes, because a word typed for this week's
  class could wait behind older ones by chance, and because `ready-made-word-sets.md` needs to place a set's cards last.*
- **The daily limits stay.** They already count 1 or 2 Writing cards a day, which is what learners will now get. The minutes in
  `study_time.py` stay too, because each deck was simulated apart, with new cards always waiting.
- **A preset that a learner already has stays as it is**, as `AGENTS.md` says. *Rejected: a repair under “Anki setup” in
  Settings, because the one release has had about 5 downloads, and a new learner never needs it.*

## PR 1: Gather new cards by position

- `give_preset` in `deck_options.py` sets `new_card_gather_priority` beside the burying of siblings, with a comment that says
  what “Deck” does to Writing cards. A deck that was imported without its presets then gets it as well.
- Tests: in `tests/set_up/test_first_word.py`, a learner adds more words than one day's new cards, and the next day's new cards
  include a Writing card. It asks Anki for the cards rather than reading the option, since the order is what a learner sees.
  `Collection.sched` puts a word's other cards back only once `deck_due_tree` is read, so the test reads it first.
- `/he/study-settings/` needs no change.

## Verification

- `pnpm build`, then `just lint && just check && just test`.
- In `just sandbox-anki`, add a word, and check that the options of “Hebrew” show “Ascending position” under “Display Order”.

## My partner's Anki

This is mine to do, and doesn't wait for the PR. In Anki, click the gear beside “Hebrew”, choose “Options”, and look under
“Display Order”. If “New card gather order” says “Deck”, choose “Ascending position” and save.
