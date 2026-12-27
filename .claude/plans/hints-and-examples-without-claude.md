# Hints and examples without Claude

## Context

Many learners won't want to use AI. Without Claude, the card helper leaves the hints to them, and
hardly says when a word needs one. A learner can't know that ספר is also “barber” if nobody tells them.

Often the app already knows. `homographsOf` in `apps/editor/src/lib/ai/homographs.ts` finds the other
words a spelling could be, but only Claude's prompts see them. This plan shows learners what the
dictionary and their deck already know, and gives Claude better facts too. Writing the hint stays the
learner's job, or Claude's.

### What needs Claude

| Claude's job | Without Claude today | After this plan | Still needs Claude or the learner |
| --- | --- | --- | --- |
| Reading hint | Nothing says one is needed | Flagged, with the other readings | Writing the phrase |
| Writing hint | Flagged for words in the deck | Fewer false alarms, and Wiktionary's other words | Writing the hint |
| Examples | A warning when one lacks the word | A link to Tatoeba | Choosing or writing one |
| A verb's prepositions | Wiktionary names them for 104 of 2,281 verbs | A link to Pealim | Matching each to a meaning |
| The check before adding | Nothing checks the hints | A hint that gives its answer away | Whether the Hebrew is right |
| Shorter meanings | Edit by hand | The same | Everything |

### What was established

Measured on 2026-12-27, on my deck's 115 words (read-only) and the local index:

- **Wiktionary knows when a Reading hint is needed.** 30 words have one, and `homographsOf` finds another
  reading for 29 of them. It also finds one for 5 words with no hint, and 4 of those are the same word
  with slightly different niqqud.
- **With the rules in PR 1, 28 words are flagged, and 27 of them have a hint.** The other is אח, “brother”
  or “alas”.
- **`homographsOf` misses verb forms.** For אוכל, “food”, it never lists אוֹכֵל, “eats”. The present for “he”
  collides most usefully (מדבר, משחק, מספר), and the index already stores it, pointed. It adds a reading for
  85 Wiktionary words that have no other.
- **The deck notice is mostly false alarms.** It shows on 13 words, and in 9 the brackets already tell the
  words apart, as “car (formal)” and “car (colloquial)” do.
- **Wiktionary's other words for an English meaning are useful but noisy.** They turn up for 81 of the 115
  words. Some are real rivals (לאן for איפה, כעת for עכשיו) and many are rare. Some rivals are missing:
  nothing links לבקש to “to ask”, because Wiktionary defines it as “to request”.
- **Pealim names a verb's preposition only sometimes**: for לחכות, להשתמש, להתקשר and לשמור, but not for לדבר,
  לעזור or לפחד. For להתקשר it says אל, where my card has לְ־.
- **Tatoeba has 213,114 Hebrew sentences**, and 173 results for כלב. The fetched page didn't include the
  sentences themselves, so nobody has judged them yet.

## Decisions

- **The app flags and never writes a hint.** Any hint built by rule would be a guess.
- **Amber means that a hint is probably needed.** A hint, or brackets that may already do the job, turns the
  message into a quiet reminder of what to tell apart. With nothing to tell apart, it says nothing.
- **A word that means the same isn't another reading.** The Reading card asks for the English, so either word
  is right.
- **Names and old senses don't count**, by the rule in `packages/card/src/meanings/rare-senses.ts`. So כלב isn't
  flagged for the name Caleb. Claude gets the same shorter list.
- **Of a verb's forms, only the present for “he” counts.** *Rejected: every form, because the index stores the
  others without niqqud, and would flag שוק for the imperative שַׁוֵּק. This misses שאלה, “she asked”.*
- **Wiktionary's other words for the English are a closed fold, never a warning**, since they turn up for most
  words. The learner judges which ones they might answer with. The fold never claims to be complete.
  *Rejected: giving that list to Claude, because Claude knows the synonyms, and rare ones invite hints that
  nobody needs.*
- **The review step repeats an amber flag, only when adding a word**, because the hints are far down the page
  and Cmd+Enter skips them. It never blocks. It covers both hints, so they behave alike.
- **Claude is told the deck's words that share the English**, when it suggests hints. It gets each one's Hebrew,
  the shared English and its Writing hint, and nothing else of it. The check doesn't get them. The site's
  privacy page changes in the same PR.
- **Examples get a link to Tatoeba.** *Rejected: shipping Tatoeba's sentences, because of the work and size.
  Rejected: Wiktionary's own examples, because only about 33 of my words have a short one, and some are
  biblical or odd. Rejected: Reverso Context, because it refused the automated request, so it is unchecked.*

## PR 1: Find a word's other readings by better rules

No visible change to the hints. It improves Claude's prompts, and the recording caution, which reads
`readingSpelled` too.

- `readingSpelled` in `packages/dictionary/src/readings.ts` also matches a verb's `presents`. It skips a present
  that ktiv male spells with a letter more: one with a qubuts, or caught by `hasUnwrittenYod` or
  `hasConsonantalYodOrVav` in `packages/hebrew/src/normalize.ts`.
- `homographsOf` and its tests move to `packages/card/src/checks/homographs.ts`, since it isn't only for Claude
  now. `homographLines` stays in `ai/`. The lookup joins `fetchReadings` in
  `apps/editor/src/lib/api/dictionary.ts`, and like it answers with none when the index is missing.
- It also takes the word's meanings, and leaves out:
  - an entry that shares an English sense with them (`sharedSenses`);
  - a name, an entry whose every definition is rare, and the rare definitions of any other;
  - a verb whose present is read like the word itself, as מוֹרֶה is both “teacher” and “teaches”.
- A word without niqqud finds its own entry by its English. If no entry matches, it lists nothing.
- Fixtures: the real lines for אוכל and אכל, added to `tests/fixtures/kaikki/`.

## PR 2: Show the other readings under the Reading hint

- `fields/OtherReadings.svelte`, shown by `FieldGroup.svelte` under the Reading hint, as `SameMeaningNotes.svelte` is
  under the Writing hint. `CardEditor.svelte` runs the search the way it runs `sameMeaningSearch`, since the
  editor stops looking a word up once an entry is picked.
- Draft wording:
  - no hint, in amber: “Without niqqud, ספר could also be:”, then a line each, like “סַפָּר, “barber””;
  - with a hint: “Make sure your hint fits only סֵפֶר, not:”, and the same list;
  - a present: “אוֹכֵל, a form of “to eat””.
- `/he/cards/` says that the card helper shows the other readings.
- Tests: with and without a hint, no other reading, a word being edited, and no niqqud. Screenshots of both
  states, and `refresh-showcase` for the site if its picture changes.

## PR 3: Quiet the deck notice when brackets tell the words apart

- In `packages/card/src/checks/meanings.ts`, a shared sense is told apart when our line has brackets that theirs
  lacks or words differently. `findSameMeaningNotes` marks each word it finds with that.
- The notice is amber only while the hint is blank and some word isn't told apart. Otherwise, with no hint, it
  says “Make sure the brackets in your meaning tell your word apart from:”.
- Tests use the real notes for מכונית and אוטו. On my deck, 13 amber notices become 4.

## PR 4: Repeat the flag in the review step

- `SaveReview.svelte` adds a line for each hint that is amber at its field, linked with `InputLink`: “ספר could also
  be read as סַפָּר or סָפַר. Add a “Reading hint” to say which word you mean.” The Writing line names the deck's
  words the same way.
- It shows nothing while editing a word, while a search is running, or after one failed. Two presses of
  Cmd+Enter still add the word.
- `learner-onboarding.md` lists every nudge the editor makes, so this PR adds the line there.
- If `choose-cards-per-word.md` has landed, a word without a Writing card gets no Writing line.

## PR 5: Say when a hint gives its answer away

- `packages/card/src/checks/hints.ts`, pure, with two rules. A Writing hint can't use the word or one of its
  forms (`usageRanges` with `wordUsage`), and a Reading hint can't contain English (`hasLatinLetters`).
- Each shows in amber under its field. None of my 42 hints trips either rule.
- The screenshot `english-hint-starting-in-hebrew` types the answer into the hint, so it needs another Hebrew word.

## PR 6: Link to Tatoeba and Pealim

- `LINKS` in `apps/editor/src/lib/links.ts` gains Tatoeba:
  `https://tatoeba.org/en/sentences/search?from=heb&to=eng&query=…`. Its link goes with the Examples field.
- `PrepositionHelp.svelte` links to Pealim, saying that Pealim names the preposition for some verbs.
- `/he/cards/` offers both beside Claude, and `/he/privacy/` adds Tatoeba to the sites it links to.
- Before merging, I look at Tatoeba's results for a noun, a verb and an adjective. If they are poor for a
  beginner, the link is dropped.

## PR 7: Tell Claude the deck's words for the same English

- `SuggestButton.svelte` waits for the editor's `sameMeaningSearch` and passes on the words that aren't told apart.
  If the search failed, it asks without them.
- `suggestPrompt` lists them, and asks for a hint that tells the word apart from each. They count as words the
  learner knows, so the rule for leaving the hint blank doesn't apply.
- `/he/privacy/` and `/he/claude/` say so, as do the header comments of `ask.ts` and `suggest.ts`.
- New eval cases for מכונית with אוטו, and for a word whose brackets already tell it apart. **`pnpm eval suggest`
  costs money, so ask me first.**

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
- A closed fold under the Writing hint: “Other Hebrew words for “where””, or “for this English” with several
  meanings. Inside, each word has Wiktionary's definition, after the line “If you could answer with one of these
  words, write a hint.”
- With none found, it shows nothing.
- `/he/cards/` mentions the fold. Screenshots of it closed and open.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- PR 8, and any PR that touches the add-on: `pnpm build`, then `just lint && just check && just test`.
- Each PR that changes the editor: `pnpm test:screenshots hints-and-examples`, with `save` for PR 4 and
  `meanings` for PR 6. Look at each new image. Each PR that changes the site: `pnpm site`, at a phone's width too.
- By hand in `pnpm sandbox no-claude-key`:
  - ספר flags “barber” and “to count”, and typing a hint quiets the flag;
  - אוכל flags “to eat”, and כלב flags nothing;
  - adding ספר without a hint shows the line in the review, and Cmd+Enter still adds it.
- In `pnpm sandbox same-meaning`, a new רכב meaning “car” is amber, and “car (any vehicle)” is quiet.
- After PRs 1 and 3, compare the rules with my deck again, read-only: about 28 readings and 4 notices.

## Left out

- **Shortening long definitions without Claude.** 2,147 of 16,217 run over 60 characters, and the one for כלב runs
  over 100. It would be the next gap to close for a learner without Claude.
- **A verb's other forms as readings**, such as שאלה, “she asked”, which needs the index to keep each form's niqqud.
