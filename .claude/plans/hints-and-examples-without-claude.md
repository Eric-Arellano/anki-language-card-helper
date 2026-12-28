# Hints and examples without Claude

## Context

Many learners won't want to use AI. Without Claude, the card helper leaves the hints to them. A learner
can't know that ספר is also “barber” if nobody tells them, and often the app already knows.

`OtherReadings.svelte` shows a word's other readings under the Reading hint, from `homographsOf` in
`packages/card/src/checks/homographs.ts`. `SameMeaningNotes.svelte` shows the deck's words for the same English
under the Writing hint, from `findSameMeaningNotes`. It is amber while the hint is blank and any of them lacks
`toldApartByAsides`. This plan shows learners the rest of what the dictionary and their deck know, and gives
Claude better facts too. Writing the hint stays the learner's job, or Claude's.

It also leaves one hint where there were two. A Writing hint and the brackets in a meaning both tell a word apart
from another Hebrew word, one line apart on the same card, and a learner has to know which to use. So the brackets
do both jobs, or whatever else `ASIDES` in `packages/card/src/checks/meanings.ts` reads as an aside, such as
“car - formal”. The Reading hint then shows only for a word that needs one. This plan holds everything about hints. The
rest of the form is in `simpler-word-form.md`.

### What needs Claude

| Claude's job | Without Claude today | After this plan | Still needs Claude or the learner |
| --- | --- | --- | --- |
| Reading hint | Flagged, with the other readings | Opens only when flagged, and repeated in the review | Writing the phrase |
| Telling apart words with the same English | A Writing hint or brackets, flagged for words in the deck | Brackets alone, and Wiktionary's other words | Writing the brackets |
| Examples | A warning when one lacks the word | A link to Tatoeba | Choosing or writing one |
| A verb's prepositions | Wiktionary names them for 104 of 2,281 verbs | A link to Pealim | Matching each to a meaning |
| The check before adding | Nothing checks the hint | A Reading hint in English | Whether the Hebrew is right |
| Shorter meanings | Edit by hand | The same | Everything |

### What was established

Measured on 2026-12-27 and 28, on my deck's 115 words (read-only) and the local index:

- **Wiktionary knows when a Reading hint is needed.** 30 words have one. `homographsOf` finds another reading for
  28 words, and 27 of them have a hint. The other is אח, “brother” or “alas”.
- **Brackets can do a Writing hint's job.** 12 words have a Writing hint, and each could be brackets, as “not the
  lesson” for כיתה could. Four of those words already have brackets as well.
- **Wiktionary's other words for an English meaning are useful but noisy.** They turn up for 81 of the 115
  words. Some are real rivals (לאן for איפה, כעת for עכשיו) and many are rare. Some rivals are missing:
  nothing links לבקש to “to ask”, because Wiktionary defines it as “to request”.
- **Pealim names a verb's preposition only sometimes**: for לחכות, להשתמש, להתקשר and לשמור, but not for לדבר,
  לעזור or לפחד. For להתקשר it says אל, where my card has לְ־.
- **Tatoeba has 213,114 Hebrew sentences**, and 173 results for כלב. The fetched page didn't include the
  sentences themselves, so nobody has judged them yet.

Deleting the Writing hint from the note type, tried in throwaway collections on Anki 26.9:

- **It needs a full sync on every device.** It keeps every card.
- **Anki rewrites a card that still names a deleted field.** The Writing card then matches no version that
  `set_up.py` knows, so the card helper takes it for one the learner edited, and never updates it again. Updating the
  card first avoids this, and needs no full sync.
- **Two learners must both delete it before they share a deck again.** Otherwise the imported words land in a second
  note type, “Hebrew+”, where the card helper can't find them.
- **Two people have the add-on.** Its one release has two downloads, so this will never be cheaper.

## Decisions

### Brackets in place of the Writing hint

- **Brackets in a meaning say which Hebrew word is wanted**, as they already say which sense of the English is.
  They show on the back of the Reading and Listening cards too, where they teach the same difference.
  *Rejected: keeping the Writing hint behind a button, because a learner must still learn when to use which, and
  the app flags none of the 12 words where I wrote one.*
- **The field leaves the note type too**, so no code is left for it. *Rejected: hiding it only, because every part of
  the app that knows the fields would keep it for good.*
- **The notice sits under the meaning it is about**, since that is where the brackets go.

### When the app speaks up

- **The app flags and never writes a hint or brackets.** Any written by rule would be a guess.
- **Amber means that one is probably needed.** A hint, or brackets that may already do the job, turns the
  message into a quiet reminder of what to tell apart. With nothing to tell apart, it says nothing.
- **The Reading hint waits behind a button, and opens itself when it is flagged**, by the rule in
  `simpler-word-form.md`.
- **A flagged hint is never required.** *Rejected: requiring one, or a click on “Skip the hint”, because without Claude
  it would stop a learner on about one word in four, by the hardest thing on the page to write.*
- **The review step repeats an amber flag, only when adding a word**, because Cmd+Enter skips the rest of the page. It
  never blocks. It covers the Reading hint and the brackets, so they behave alike.
- **Wiktionary's other words for the English are a closed fold, never a warning**, since they turn up for most
  words. The learner judges which ones they might answer with. The fold never claims to be complete.
  *Rejected: giving that list to Claude, because Claude knows the synonyms, and rare ones invite brackets that
  nobody needs.*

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

### Claude and other sites

- **Claude is told the deck's words that share the English**, when it improves the meanings. It gets each one's
  Hebrew and the meaning it shares, brackets included, and nothing else of it. The check doesn't get them. The site's
  privacy page changes in the same PR.
- **Examples get a link to Tatoeba.** *Rejected: shipping Tatoeba's sentences, because of the work and size.
  Rejected: Wiktionary's own examples, because only about 33 of my words have a short one, and some are
  biblical or odd. Rejected: Reverso Context, because it refused the automated request, so it is unchecked.*

## PR 1: Move the deck notice under the meaning it is about

- `SameMeaningNotes.svelte` moves from the Writing hint to the Meanings section, and asks only for brackets: “Your deck
  has other words for this English. To tell yours apart, add to the meaning, like “car (formal)”:”. It no longer says
  whether each word has a hint.
- `toldApartByAsides` still decides between amber and gray. Until PR 3, a Writing hint quiets the notice too, so the
  words that have one don't turn amber.
- Tests: the notice under the right one of several meanings, and the screenshots of `same-meaning` move to `meanings`.

## PR 2: Have Claude suggest brackets, not a Writing hint

- “Suggest with Claude” writes the Reading hint and examples only. What `suggest.ts` says of a good Writing hint moves
  to the rules for a meaning's English in `meaning-rules.ts`, for “Improve with Claude”, which already offers another
  wording for a line and leaves the learner's own alone.
- `MeaningsSection.svelte` waits for the editor's `sameMeaningSearch`, and passes on the words without
  `toldApartByAsides`. If the search failed, it asks without them. `canImproveMeanings` counts such a word as something to do.
- `check.ts` asks for brackets wherever it now asks for a Writing hint, and drops its rules for telling the two apart.
- `/he/privacy/` and `/he/claude/` say what Claude gets, as do the header comments of `ask.ts` and `meanings.ts`.
- The evals' Writing hint cases move from `suggest` to `meanings`, with new ones for מכונית beside אוטו, and for a word
  whose brackets already tell it apart. `suggest-sefer.json` and `check-kelev-planted.json` are recorded again.
  **Both cost money, so ask me first.**

## PR 3: Remove the Writing hint

- Lands once my hints are moved, by the steps in “Moving our cards”.
- The field goes from `note-type.ts` and the Writing card's front and back, with a new recorded version of each, and
  from everything that reads them. `pnpm snapshot-note-type` and the fixtures are taken again from Anki after the field
  is deleted there, since a fixture is real data.
- `find_fields_problem` in the add-on accepts a leftover “Writing hint”, and nothing else it doesn't know. So the card
  helper works before and after the field is deleted.
- `/he/cards/`'s “Words with the same English meaning” shows brackets, with a new picture, and `/he/better-cards/` has
  one kind of hint.

## PR 4: Open the Reading hint only when the word needs one

- `homographsOf`'s answer opens the box in amber. Without a flag, “Hints and examples” shows the examples and “+ Add a
  reading hint”.
- The other readings show above the box, since they are why it opened.
- While a search runs again, the last answer holds, so typing never makes the box come and go.
- `/he/better-cards/` says when the box opens. Its picture is of ספר, which opens it.
- Tests: flagged, not flagged, a flag that goes away, one that goes after the learner typed, text from Claude, a held
  word, and a link from the save bar to a waiting hint.

## PR 5: Repeat the flag in the review step

- `SaveReview.svelte` adds a line for each amber flag, linked with `InputLink`: “ספר could also be read as סַפָּר or
  סָפַר. Write a “Reading hint” to say which word you mean.” The line about brackets names the deck's words the same
  way.
- It shows nothing while editing a word, while a search is running, or after one failed. Two presses of
  Cmd+Enter still add the word.
- If `choose-cards-per-word.md` has landed, a word without a Writing card gets no line about brackets.

## PR 6: Say when a Reading hint is in English

- `packages/card/src/checks/hints.ts`, pure: a Reading hint can't contain English (`hasLatinLetters`), which would give
  its answer away. It shows in amber under the field. None of my 30 trips it.

## PR 7: Link to Tatoeba and Pealim

- `LINKS` in `apps/editor/src/lib/links.ts` gains Tatoeba:
  `https://tatoeba.org/en/sentences/search?from=heb&to=eng&query=…`. Its link goes with the Examples field.
- `PrepositionHelp.svelte` links to Pealim, saying that Pealim names the preposition for some verbs.
- `/he/cards/` offers both beside Claude, and `/he/privacy/` adds Tatoeba to the sites it links to.
- Before merging, I look at Tatoeba's results for a noun, a verb and an adjective. If they are poor for a
  beginner, the link is dropped.

## PR 8: Look words up by their English

- The index gains a `senses` table, from a definition's sense key to its entry: about 30,000 rows.
  `INDEX_SCHEMA_VERSION` becomes 11, in `build.ts` and in the add-on's `dictionary.py`.
- `senseKeys` moves from `packages/card/src/checks/meanings.ts` to `packages/dictionary/src/senses.ts`, because
  `dictionary` can't import `card`. The version's comment names it as something the index stores.
- `/api/dictionary/entries` takes a third query, `{ senseKeys }`, in `entries.ts`, `dictionary.py` and
  `testing/local-index.ts`. Its rows carry the sense key in place of the spelling keys.
- Tests: the contract cases in `tests/contract/page-files.json`, and the Python test that both sides agree.
- After merging, I run `pnpm build-index`. The release needs no new upload, since it ships the source file.

## PR 9: List Wiktionary's other words for the English

- `packages/card/src/checks/other-words.ts` picks from the entries found. It keeps the same part of speech, and
  leaves out the word itself, rare senses, names, and words the deck notice already shows. It filters before any
  cap on how many show. A verb shows its infinitive.
- A closed fold under the meanings: “Other Hebrew words for “where””, or “for this English” with several
  meanings. Inside, each word has Wiktionary's definition, after the line “If you could answer with one of these
  words, say in brackets what sets yours apart.”
- With none found, it shows nothing.
- `/he/cards/` mentions the fold. Screenshots of it closed and open.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- PR 3, PR 8, and any other PR that touches the add-on: `pnpm build`, then `just lint && just check && just test`.
- Each PR that changes the editor: the screenshot specs of the sections it touches, `meanings`, `hints-and-examples` or
  `save`. Look at each new image. Each PR that changes the site: `pnpm site`, at a phone's width too.
- By hand in `pnpm sandbox no-claude-key`: כלב shows no hint box, and ספר opens one in amber. Adding ספר without a hint
  shows the line in the review, and Cmd+Enter still adds it.
- In `pnpm sandbox same-meaning`, a new רכב meaning “car” is amber under that meaning, and “car (any vehicle)” is gray.
- Before PR 3 is released, run the steps below in two `just sandbox-anki` profiles that share a deck.

## Moving our cards

These are mine to do, in this order. My partner's Anki needs steps 2 to 4 as well, on the same evening, with no deck
shared until both are done.

1. With PR 1 and before PR 3, open each of my 12 words that have a Writing hint, and put what it says in the meaning's
   brackets.
2. Install the release that has PR 3, and add or save a word. That updates the Writing card, which has to come before
   step 4.
3. Sync every phone and computer.
4. In Anki, choose Tools › Manage Note Types, select “Hebrew”, click “Fields”, and delete “Writing hint”. Then sync,
   and choose to upload. On the phone, choose to download.
5. Send my partner the deck, which brings him the brackets.

Then a last small PR has `find_fields_problem` stop accepting the old field.

## Left out

- **Shortening long definitions without Claude.** 2,147 of 16,217 run over 60 characters, and the one for כלב runs
  over 100. It would be the next gap to close for a learner without Claude.
- **A verb's other forms as readings**, such as שאלה, “she asked”, which needs the index to keep each form's niqqud.

## Open

- **Open:** whether anyone else installs a release that still has the Writing hint before PR 3 is out. If so, the check
  in `anki-set-up-and-study-time.md` must tell them how to delete the field.
