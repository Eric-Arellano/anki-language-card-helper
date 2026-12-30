# Shorten or skip a word's Reading hint

## Context

A Reading card shows a word without niqqud. When the spelling has other readings, the card helper drafts a hint that rules out
every one of them. Some are words that a learner will never meet, even in English:

| Word | Draft | Better |
| --- | --- | --- |
| דלק, “fuel” | a noun, not “marten” | a noun, not a verb |
| עיר, “city” | not “donkey foal” | no hint |

Neither is easy to fix today. Cutting “marten” by hand loses “not a verb”, which the draft says only when it quotes nothing. And
“No hint needed” shows only once the learner empties the hint.

So each reading gets a checkbox, and the card helper writes the hint from the ones still ticked.

### What was established

Measured on 2026-12-30, on the local index, with the meanings that Wiktionary gives:

- **The hint's text says which boxes are ticked.** 2,117 entries need a hint. With one box for all the readings that the part of
  speech rules out, and one for each distinct quote, every combination of ticks gives a different text.
- **One box per reading wouldn't.** For 210 of the 2,117, different ticks give the same text, since “a noun, not a verb” rules
  out two verbs at once.
- **Most words have one box**: 1,647 have one, 368 have two, 102 have three or more, and none has more than five.
- **31 of my deck's 115 words need a hint**, and 4 of those have none: בית, אח, ילדה and שאלה.
- **Claude's check already accepts a hint that leaves out a rare reading.** Its prompt says so, and its eval has “a noun, not a
  verb” for דלק.

## Decisions

### The checkboxes

- **Every box starts ticked on a new word**, so the full hint is filled in as today, and skipping the section is safe.
  - *Rejected: making the learner choose, because it adds a click to about 1 in 4 words.*
  - *Rejected: Claude ticking them, because in #495 it could change the hint of only 363 of 8,865 everyday words, and for some
    words it left out different readings each time.*
- **All the readings that the part of speech rules out share one box**, because dropping one of them wouldn't change the hint.
- **The ticks are read back from the hint, and never stored.** This extends today's rule that the hint is the app's while it reads
  exactly as the app would write it. It works for a restored draft and a word opened from Anki too.
- **The hint still follows the word.** When its niqqud, part of speech or meanings change, a reading that was unticked stays
  unticked, and one that is new to the list starts ticked.
- **A hint that the learner typed wins.** The boxes become today's plain list, and a button goes back to the card helper's hint.
  *Rejected: boxes that replace typed text, because one click could lose it. Rejected: dropping the text box, because a Hebrew
  phrase is a good hint too.*

### No hint

- **“No hint needed” is stored as `NO_READING_HINT`**, from `packages/card/src/reading-hint.ts`, and the Styling hides the line.
- **A blank hint without the marker still blocks a save**, as today. The learner can use the draft or say that no hint is needed.
- **Unticking the last box stores the marker. Emptying the text box doesn't**, since the learner may be about to type.
- **Opening a word never changes its hint**, marker or not, because the learner didn't make that change.
- **Where the Styling was edited by the learner, the card shows a bare “Hint:”.** The card helper never changes such a Styling.

## PR 1: Tick the readings that the hint rules out

- `reading-hint.ts` groups the readings into boxes, writes the hint for the ticked ones, and reads the ticks back from a hint.
  With at most five boxes, reading them back can try every combination. `NO_READING_HINT` reads back as none ticked.
- `reading-hint.svelte.ts` keeps what was unticked while the word changes. This replaces its rule that a choice of no hint holds
  only until the draft changes. `OtherReadings.svelte` shows the boxes, or the plain list beside a hint that the learner typed. A
  box that stands for several readings lists each of them.
- `ask.ts` leaves out a hint written from any combination of ticks, not only the full draft, so Claude never argues with it.
- `/he/adding-words/` says to untick a word you'd never mix up. Run `refresh-showcase`, since its picture shows the list.
- Tests: in `reading-hint.test.ts`, the boxes and the hint for each combination of דלק and ספר, two verbs that share a box, and
  the ticks read back from each hint, from the marker and from typed text. In `reading-hint.svelte.test.ts`, a changed word that
  keeps what was unticked and ticks what is new, and going back from a typed hint. They replace its cases that only have the full
  draft follow the word, and those for a choice of no hint. One component test unticks “marten” and saves. Screenshots of
  `reading-hint`: some unticked, none ticked, and a typed hint.

## Verification

- `pnpm lint && pnpm check && pnpm test`, and the `reading-hint` screenshots, looking at each new image.
- In `just sandbox-anki`, untick “marten” for דלק. The hint reads “a noun, not a verb”, and the word opens again with the same
  ticks. Claude is real there, so ask me first if a key is set.

## Related work

“Remove the Writing hint from the note type”, in `tell-same-english-words-apart.md`, edits the same Styling, which has
the rule for `.no-hint` in the repo. Its snapshot must keep that rule, so it needs to be in my Anki first.
