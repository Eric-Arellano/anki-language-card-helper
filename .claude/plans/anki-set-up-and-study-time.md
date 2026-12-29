# Anki set-up and study time

## Context

My partner started from my deck. Its options and FSRS, Anki's newer scheduler, came out wrong, and I
fixed them by hand while sitting next to him.

`set_up.py` in the add-on gives Anki what a learner's first word needs, and their first add repairs a deck
they imported. Under “Study time” in Settings, a learner chooses how many minutes to study, and
`study_time.py` sets the daily limits. This plan lets them see in Settings whether the rest of Anki is set up
for their cards.

### What was established

Tried in throwaway collections on Anki 26.9, 2026-12-28:

- **FSRS never travels with a deck.** After an import it is off until the learner adds a word, and it stays
  off if they have also studied other cards.
- **Without presets in the file, both decks land on Anki's Default preset** until the learner's first add.
  Default doesn't hold back a word's other cards until later days.
- **With presets, the sender's limits come along**, and can overwrite the learner's own. `/he/sharing/` has both
  sides leave them out, but an older file may still hold them.
- **A file without presets never changes a learner's options**, whichever boxes they tick.
- **What is already safe:** a learner who chose FSRS off keeps it off. A second import from the same sender
  keeps a limit the learner raised, if their first import brought that preset. One Undo takes back the first add.
- **A learner who makes a word before importing gets a second note type, “Hebrew+”.** The card helper finds
  none of the imported words, and says nothing.
- **FSRS can be turned on after some reviews**, through `update_deck_configs`, as the Options window does. Due
  dates stay, no full sync is needed, and one Undo reverts it.
- **A deck's own limits, which Anki calls “This deck”, stay with the learner.** An exported deck leaves them out,
  even with presets, and importing the deck again keeps them.

## Decisions

- **Only the first add repairs an imported deck by itself**, since until then the learner has chosen nothing
  with the card helper. After that, a repair is theirs to ask for in Settings.
- **A repair keeps the daily limits that the learner changed on Anki's Default preset**, and leaves alone a
  “Hebrew” deck that also holds cards of their own.
- **A study time is kept in our decks' own limits, not in a preset**, so moving a deck to another preset leaves
  it alone.
- **Settings checks the set-up**, for a learner whose first add has passed. It is one quiet line when all is
  well. Its fix never changes a daily limit.
- **Nothing about the set-up is said while making a word**, because a newcomer doesn't know yet what it
  means.

## PR 1: Check Anki's set-up in Settings

- A section that says “Anki is set up for your cards.”, or lists what is wrong, with one “Fix” button:
  - FSRS is off, and the learner never chose that;
  - a deck of ours is on Anki's Default preset. `_give_preset` with `keeps_limits` fixes it, but puts our
    numbers in place of Anki's own 20 new cards and 200 reviews. So where the deck has no limits of its own, the
    fix first gives it the ones in use, as `_limits_in_use` in `study_time.py` reads them.
- It also says when imported words are in a note type of their own, such as “Hebrew+”, and links to the site's
  help page, which gains a section on it.
- Tests: each problem alone, all well, FSRS chosen off, and that the fix is one Undo and changes no limit,
  whether the learner chose a study time or not.

## Verification

- `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and `just lint && just check && just test`, and the
  screenshot spec of Settings.
- In `just sandbox-anki`, import a deck exported from a second sandbox as `/he/sharing/` says, and add a word. Put
  “Hebrew” on Anki's Default preset, and click “Fix”: the study time stays.

## Open

- **Open:** what to tell a learner whose words are in “Hebrew+”. Anki's “Change Note Type” would merge them, but
  asks for a full sync. Try it before writing the help page's section.
- **Open:** whether to use the learner's own seconds per card once they have enough reviews. `STUDY_TIMES` comes
  from one person, and a slower beginner will take longer than it says.
