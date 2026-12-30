# Shorten or skip a word's Reading hint

## Context

A Reading card shows a word without niqqud. When the spelling has other readings, the card helper drafts a hint that rules out
every one of them. Some are words that a learner will never meet, even in English:

| Word | Draft | Better |
| --- | --- | --- |
| דלק, “fuel” | a noun, not “marten” | a noun, not a verb |
| עיר, “city” | not “donkey foal” | no hint |

Neither is easy to fix today. Cutting “marten” by hand loses “not a verb”, which the draft says only when it quotes nothing. And a
word with another reading can't be saved while its hint is blank.

So each reading gets a checkbox, and the card helper writes the hint from the ones still ticked.

### What was established

Measured on 2026-12-30, on the local index, with the meanings that Wiktionary gives:

- **The hint's text says which boxes are ticked.** 2,117 entries need a hint. With one box for all the readings that the part of
  speech rules out, and one for each distinct quote, every combination of ticks gives a different text.
- **One box per reading wouldn't.** For 210 of the 2,117, different ticks give the same text, since “a noun, not a verb” rules
  out two verbs at once.
- **Most words have one box**: 1,647 have one, 368 have two, 102 have three or more, and none has more than five.
- **31 of my deck's 115 words need a hint**, and 4 of those have none: בית, אח, ילדה and שאלה.
- **Anki prints “Hint:” for a field that holds only an empty `<span>`**, tried in a throwaway collection on Anki 26.09.5. A bare
  `<div></div>` counts as blank there, but one with a class doesn't.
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

- **“No hint wanted” is stored as `<span class="no-hint"></span>` in `Reading hint`**, and the Styling hides the line. This follows
  `no-prep` in `meanings/html.ts`, which tells a None that the learner chose from a preposition that nobody has chosen yet.
  - *Rejected: letting a blank hint mean it, because nobody may have looked at that word. Rejected: a tag, because the add-on would
    have to learn to write and remove one. Rejected: `<div></div>`, which needs no Styling, because nobody could tell what it means.*
- **A blank hint without the marker still blocks a save**, as today. The learner can use the draft or say that no hint is needed.
- **Unticking the last box stores the marker. Emptying the text box doesn't**, since the learner may be about to type.
- **Opening a word never changes its hint**, marker or not, because the learner didn't make that change.
- **Where the Styling was edited by the learner, the card shows a bare “Hint:”.** The card helper never changes such a Styling.

## PR 1: Let a word go without a Reading hint

- **I add the rule to the Styling in my Anki**, `.reading-hint:has(.no-hint) { display: none; }`, and then `pnpm snapshot-note-type`
  records it. `set_up.py` brings other learners' Styling up to date the next time they add or save a word. The README beside the
  templates lists `no-hint` with the other classes that the app writes into fields.
- `packages/card/src/reading-hint.ts` names the marker. `reading-hint.svelte.ts` counts it as a hint that is decided, and neither
  as missing nor as the learner's own text.
- `ReadingHint.svelte` offers “No hint needed” beside “Use the draft: …” while the hint is missing. Once chosen, the form says that
  the card will show no hint, and still offers the draft.
- The marker never shows as text: not in the text box, not in what a field held before, and not in the review before a save.
- Tests: in `reading-hint.svelte.test.ts`, the marker on a new word, on one opened from Anki, and on a word that changes so that it
  needs no hint. One component test clicks “No hint needed” and saves. Screenshots of
  `reading-hint` and `cards`.

## PR 2: Tick the readings that the hint rules out

- `reading-hint.ts` groups the readings into boxes, writes the hint for the ticked ones, and reads the ticks back from a hint.
  With at most five boxes, reading them back can try every combination.
- `reading-hint.svelte.ts` keeps what was unticked while the word changes. `OtherReadings.svelte` shows the boxes, or the plain list
  beside a hint that the learner typed. A box that stands for several readings lists each of them.
- `ask.ts` leaves out a hint written from any combination of ticks, not only the full draft, so Claude never argues with it.
- `/he/adding-words/` says to untick a word you'd never mix up. Run `refresh-showcase`, since its picture shows the list.
- Tests: in `reading-hint.test.ts`, the boxes and the hint for each combination of דלק and ספר, two verbs that share a box, and the
  ticks read back from each hint, from the marker and from typed text. In `reading-hint.svelte.test.ts`, a changed word that keeps
  what was unticked and ticks what is new, and going back from a typed hint. They replace its cases that only have the full draft
  follow the word. One component test unticks “marten” and saves. Screenshots of `reading-hint`: some unticked, none ticked, and
  a typed hint.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and the screenshot specs it names, looking at each new image.
- PR 1: `pnpm build`, then `just lint && just check && just test`, since the add-on carries the Styling.
- PR 1: in `just sandbox-anki`, save עיר with no hint. Its Reading card shows no “Hint:” line, and the word opens again as decided.
  Claude is real there, so ask me first if a key is set.
- PR 2: in the sandbox, untick “marten” for דלק. The hint reads “a noun, not a verb”, and the word opens again with the same ticks.

## Related work

“Remove the Writing hint from the note type”, in `tell-same-english-words-apart.md`, edits the same Styling and takes its own
snapshot. Whichever lands second takes its snapshot after the first.
