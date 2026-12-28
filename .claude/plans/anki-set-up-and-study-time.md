# Anki set-up and study time

## Context

My partner started from my deck. Its options and FSRS, Anki's newer scheduler, came out wrong, and I
fixed them by hand while sitting next to him. Then he asked how many new cards fit in the 5 to 10 minutes
a day he wants to spend. Anki's Options window couldn't tell him, and asks for four numbers across two decks.

`set_up.py` in the add-on gives Anki what a learner's first word needs. An imported deck already has the
note type and the decks, so most of that is skipped. This plan makes set-up right after an import, and
lets a learner choose minutes instead of numbers.

### What was established

Tried in throwaway collections on Anki 26.9, 2026-12-28:

- **FSRS never travels with a deck.** After an import it is off until the learner adds a word. If they study
  first, `_turn_on_fsrs` sees their reviews and never turns it on.
- **Without presets in the file, or with “Import any deck presets” off, both decks land on Anki's Default
  preset**, and nothing repairs them. Default doesn't hold back a word's other cards until later days.
- **With presets, the sender's limits come along.** That can overwrite the learner's own: someone who had made
  their own word, with limits of 15 and 4, went to the sender's 7 and 1.
- **A file without presets never changes a learner's options**, whichever boxes they tick.
- **What is already safe:** a learner who chose FSRS off keeps it off. A second import from the same sender
  keeps a limit the learner raised, if their first import brought that preset. One Undo takes back the first add.
- **A learner who makes a word before importing gets a second note type, “Hebrew+”.** The card helper finds
  none of the imported words, and says nothing.
- **FSRS can be turned on after some reviews**, through `update_deck_configs`, as the Options window does. Due
  dates stay, no full sync is needed, and one Undo reverts it.
- **Anki shows no new cards on a day that reaches the review limit.** Its Options window warns when that limit is
  under 10 times the new cards.

Minutes a day come from Anki's simulator with FSRS's default parameters, retention as in `set_up.py`, new
cards that never run out, and my own means: 32 seconds for a new card's first day, 11 for a Reading or
Listening review and 14 for a Writing one. Reviews are limited to 10 times the new cards, except in the last row.

| New cards a day | Of them, Writing | Month 1 | Month 3 | Month 6 | Month 12 |
| --- | --- | --- | --- | --- | --- |
| 3 | 1 | 3 | 5 | 6 | 6 |
| 5 | 1 | 6 | 8 | 10 | 10 |
| 8 | 2 | 9 | 13 | 16 | 17 |
| 10 | 2 | 12 | 17 | 20 | 21 |
| 20, as today, with no limit | 4 | 23 | 34 | 44 | 54 |

Without the limit, 5 new cards a day reaches 13 minutes by month 12. With it, a learner starts 14% fewer cards in the
year.

## Decisions

- **The learner's first add repairs an imported deck.** Until then they have chosen nothing with the card
  helper. A deck of ours on Anki's Default preset gets ours. Any other preset stays, since we can't tell
  whether they chose it.
  *Rejected: an “Add a shared deck” button, because it is several times the work and a new way to change
  notes. Rejected: explaining it on the site only, because those are the steps that went wrong.*
- **FSRS turns on when every review in Anki is of our cards**, not only when there are none. It still stays off
  for a learner who chose that, or who has a schedule in other decks.
- **A shared file leaves out the presets**, so nobody's limits reach anyone else.
- **Settings asks how long to study, and sets every number from the answer**: 5, 10, 15 or 20 minutes, from the
  table above. A learner starts on 10.
  *Rejected: starting on 15, or on today's 20 cards, because he wants 5 to 10 minutes, and a shared deck always
  has new cards waiting.*
- **Reviews are limited to 10 times the new cards**, in each deck: 5 new cards means 50 reviews. That is the least
  Anki advises. After a week away, a learner meets a day's worth and not the whole backlog, and new cards wait until
  the reviews are caught up. It is also what keeps “about 10 minutes” true after the first few months.
  *Rejected: no limit, because a backlog is what makes people quit.*
- **Anki's options stay open to whoever wants them.** Numbers that match no choice show as “Your own numbers”,
  and stay until the learner picks a time.
- **Settings also checks the set-up**, for a learner whose first add has passed. It is one quiet line when all is
  well. Its fix never changes a daily limit.
- **Neither is asked while making a word.** *Rejected: asking for a time on the first word, because it asks
  about something a newcomer doesn't know yet.*

## PR 1: Set up an imported deck on the learner's first add

- In `set_up.py`, when `has_added_word` is false and the deck already has words:
  - `_give_preset` for each of our decks on Anki's Default preset;
  - FSRS by the rule above, through `update_deck_configs` with `fsrs=True`, since it also works out each reviewed
    card's memory. It joins the add's Undo.
- `/he/sharing/`: sending says to turn “Include deck presets” off, because Anki may remember it from last time.
  Receiving drops “Import any deck presets”. `just anki-screens` retakes both pictures.
- `AGENTS.md`'s rule and the header of `set_up.py` say what a first add may change in an imported deck.
- Tests, from a real export: with and without presets, studied before the first add, a review in another
  deck, FSRS chosen off, a preset of the learner's own, one Undo, and that nothing changes `scm`.
  `test_a_learner_who_imported_a_deck_has_added_no_word_until_they_add_one` expects nothing to set up, so
  its import needs both presets and FSRS.

## PR 2: Choose how long to study each day

- A section of `Settings.svelte`, “Studying”: “How long do you want to study each day?”, then a choice such as
  “About 10 minutes: 5 new cards a day”. Under them: “Each word makes about three cards. The first weeks take
  less time, because fewer cards come back. If you fall behind, new cards wait until you catch up.”
- The add-on holds the table, answers with the choices and the numbers in use, and takes the minutes picked. It
  reads the limits Anki really applies, including one set under “This deck”.
- Picking a time is one Undo. A deck on Anki's Default preset, or on one that a deck of someone else's shares,
  gets a preset of ours first, so no other deck changes. It clears a limit set under “This deck”, and leaves one
  for today alone.
- A new learner's presets in `set_up.py` start at the 10-minute numbers, from the same table. `Preset` gains the
  review limit, which today is Anki's own 200.
- The table's comment says how the minutes were measured, so that someone can measure them again.
- The comment in `Settings.svelte` says that daily limits stay in Anki's options, so it changes. So does
  `AGENTS.md`'s rule, and `/he/privacy/`, which says that only “Add to deck” and “Save changes” change the deck.
- `/he/studying/`'s “Change how many cards you see” becomes this choice, with a picture from `pnpm showcase`.
  The picture of Anki's Options window goes, and its capture in `anki_screens/`.
- Tests: each choice, numbers that match none, a preset another deck shares, a limit under “This deck”, one Undo,
  and screenshots at a phone's width too.

## PR 3: Check Anki's set-up in Settings

- A section that says “Anki is set up for your cards.”, or lists what is wrong, with one “Fix” button:
  - FSRS is off, and the learner never chose that;
  - a deck of ours is on Anki's Default preset. Ours then keeps the daily limits it had.
- It also says when imported words are in a note type of their own, such as “Hebrew+”, and links to the site's
  help page, which gains a section on it.
- Tests: each problem alone, all well, FSRS chosen off, and that the fix is one Undo and changes no limit.

## Verification

- `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and `just lint && just check && just test`, and the
  screenshot spec of Settings.
- In `just sandbox-anki`, import a deck exported from a second sandbox as `/he/sharing/` says. Study a card, then
  add a word. Anki's Options show our two presets, and FSRS on. Pick “About 5 minutes”, and import again: the
  numbers stay.

## Open

- **Open:** what to tell a learner whose words are in “Hebrew+”. Anki's “Change Note Type” would merge them, but
  asks for a full sync. Try it before writing the help page's section.
- **Open:** whether to use the learner's own seconds per card once they have enough reviews. The table comes
  from one person, and a slower beginner will take longer than it says.
