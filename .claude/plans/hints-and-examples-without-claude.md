# Hints and examples without Claude

## Context

Many learners won't want to use AI. Without Claude, the card helper leaves the hints to them. A learner
can't know that ספר is also “barber” if nobody tells them, and often the app already knows.

`OtherReadings.svelte` shows a word's other readings under the Reading hint, from `homographsOf` in
`packages/card/src/checks/homographs.ts`. This plan makes the Reading hint show only for a word that needs one, and adds
what else a learner can use without Claude. Writing the hint stays the learner's job, or Claude's.

The Writing hint, and everything about two Hebrew words with the same English, is in
`tell-same-english-words-apart.md`. The two plans can land in either order.

### What needs Claude

| Claude's job | Without Claude today | After this plan | Still needs Claude or the learner |
| --- | --- | --- | --- |
| Reading hint | Flagged, with the other readings | Opens only when flagged, and repeated in the review | Writing the phrase |
| Examples | A warning when one lacks the word | A link to Tatoeba | Choosing or writing one |
| A verb's prepositions | Wiktionary names them for 104 of 2,281 verbs | A link to Pealim | Matching each to a meaning |
| The check before adding | Nothing checks the hint | A Reading hint in English | Whether the Hebrew is right |
| Shorter meanings | Edit by hand | The same | Everything |

### What was established

Measured on 2026-12-27 and 28, on my deck's 115 words (read-only) and the local index:

- **Wiktionary knows when a Reading hint is needed.** 30 words have one. `homographsOf` finds another reading for
  28 words, and 27 of them have a hint. The other is אח, “brother” or “alas”.
- **Pealim names a verb's preposition only sometimes**: for לחכות, להשתמש, להתקשר and לשמור, but not for לדבר,
  לעזור or לפחד. For להתקשר it says אל, where my card has לְ־.
- **Tatoeba has 213,114 Hebrew sentences**, and 173 results for כלב. The fetched page didn't include the
  sentences themselves, so nobody has judged them yet.

## Decisions

### When the app speaks up

- **The app flags and never writes a hint.** Any written by rule would be a guess.
- **Amber means that one is probably needed.** Once there is a hint, the message is a quiet reminder of what to tell
  apart. With nothing to tell apart, it says nothing.
- **The Reading hint waits behind a button, and opens itself when it is flagged**, by the rule in
  `writing-for-learners.md`. A blank one that nobody opened goes away with its flag.
- **A flagged hint is never required.** *Rejected: requiring one, or a click on “Skip the hint”, because without Claude
  it would stop a learner on about one word in four, by the hardest thing on the page to write.*
- **The review step repeats an amber flag, only when adding a word**, because Cmd+Enter skips the rest of the page. It
  never blocks.

### What counts as another reading

- **Each other reading shows only its first definition**, as Wiktionary's entries do when picking one. A
  verb read as its past or present says so, as in “סָפַר, the past tense of ‘to count’”, because
  Wiktionary points a verb by its past and defines it by its infinitive.
- **A word that means the same isn't another reading.** The Reading card asks for the English, so either word
  is right.
- **Names and old senses don't count**, by the rule in `packages/card/src/meanings/rare-senses.ts`. So כלב isn't
  flagged for the name Caleb. Claude gets the same shorter list.
- **Of a verb's forms, only the present for “he” counts.** *Rejected: every form, because the index stores the
  others without niqqud, and would flag שוק for the imperative שַׁוֵּק. This misses שאלה, “she asked”.*
  Nor does a present that everyday spelling writes with another letter count: מְדֻבָּר is מדובר, not מדבר.
- **A word without niqqud finds its own entry by its English.** If no entry matches, it lists nothing.

### Other sites

- **Examples get a link to Tatoeba.** *Rejected: shipping Tatoeba's sentences, because of the work and size.
  Rejected: Wiktionary's own examples, because only about 33 of my words have a short one, and some are
  biblical or odd. Rejected: Reverso Context, because it refused the automated request, so it is unchecked.*

## PR 1: Open the Reading hint only when the word needs one

- `homographsOf`'s answer opens the box in amber. Without a flag, “Hints and examples” shows only the examples, and “+ Add
  a hint to the Hebrew” joins the row of buttons in `CardEditor.svelte`, whose `waitingFields` holds the box back.
- The other readings show above the box, since they are why it opened.
- While a search runs again, the last answer holds, so typing never makes the box come and go.
- `/he/better-cards/` says when the box opens. Its picture is of ספר, which opens it.
- Tests: flagged, not flagged, a flag that goes away, one that goes after the learner typed, text from Claude, a held
  word, and a link from the save bar to a waiting hint.

## PR 2: Repeat the flag in the review step

- `SaveReview.svelte` adds a line for an amber flag, linked with `InputLink`: “ספר could also be read as סַפָּר or
  סָפַר. Write a “Reading hint” to say which word you mean.”
- It shows nothing while editing a word, while a search is running, or after one failed. Two presses of
  Cmd+Enter still add the word.

## PR 3: Say when a Reading hint is in English

- `packages/card/src/checks/hints.ts`, pure: a Reading hint can't contain English (`hasLatinLetters`), which would give
  its answer away. It shows in amber under the field. None of my 30 trips it.

## PR 4: Link to Tatoeba and Pealim

- `LINKS` in `apps/editor/src/lib/links.ts` gains Tatoeba:
  `https://tatoeba.org/en/sentences/search?from=heb&to=eng&query=…`. Its link goes with the Examples field.
- `PrepositionHelp.svelte` links to Pealim, saying that Pealim names the preposition for some verbs.
- `/he/cards/` offers both beside Claude, and `/he/privacy/` adds Tatoeba to the sites it links to.
- Before merging, I look at Tatoeba's results for a noun, a verb and an adjective. If they are poor for a
  beginner, the link is dropped.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- Any PR that touches the add-on: `pnpm build`, then `just lint && just check && just test`.
- Each PR that changes the editor: the screenshot specs of the sections it touches, `hints-and-examples` or `save`. Look
  at each new image. Each PR that changes the site: `pnpm site`, at a phone's width too.
- By hand in `pnpm sandbox no-claude-key`: כלב shows no hint box, and ספר opens one in amber. Adding ספר without a hint
  shows the line in the review, and Cmd+Enter still adds it.

## Left out

- **Shortening long definitions without Claude.** 2,147 of 16,217 run over 60 characters, and the one for כלב runs
  over 100. It would be the next gap to close for a learner without Claude.
- **A verb's other forms as readings**, such as שאלה, “she asked”, which needs the index to keep each form's niqqud.

## Open

- **Open:** whether to lay the form out again once this plan and `tell-same-english-words-apart.md` land. With no Writing
  hint, and a Reading hint only when a word needs one, “Hints and examples” will hold only examples for most words.
  - The Reading hint could move to “Word”, beside the spelling that has two readings, as the notice about another word
    for “car” moves under its meaning. Then what a word needs or probably needs would all come before the line “That's
    all a word needs. The rest makes its cards better.” Against it, the hardest thing to write would come early.
  - That line avoids calling the rest optional, because an amber hint isn't quite. Reword or move it with the layout.
  - Before deciding, watch someone who has never seen the card helper add a word with a picture, in
    `pnpm sandbox new-learner` and without my help.
