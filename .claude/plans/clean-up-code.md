# Clean up the code

**Order**: PRs 1 to 10 in sequence, then PRs 11 to 15 in parallel, then PR 16.

## Context

I added many features in December, and the plans here will add many more. This pass makes the code they build on easier to
change: one name for each thing, one place for each rule, and types that can't hold a state that makes no sense.

The code is in good shape, so this is a list of specific fixes and not a redesign.

### What was established

Surveyed on 2026-12-31, at #546:

- **What was read**: all the source of `packages/`, the editor's `src/lib/` outside `components/`, the scripts of its larger
  components, and most of `hebrew_editor`. The site, `hebrew_editor_dev`, the smaller components and the tests were only skimmed.
- **No comment or doc names a file that is gone**, and no Python function is unused.
- **`CardEditor.svelte` and the save bar change most.** In three weeks, 74 commits changed `CardEditor.svelte`, and 37 changed
  `SaveBar.svelte`.
- **`CardEditor.svelte` grows back.** The last pass took it from 581 lines to 375 on December 29, and two days later it has 415.
  Its sections “Grammar” and “Make your cards better” are still written out in it, so each feature there adds to it.
- **Splitting it works**, as a trial of PR 10 showed, whose code was thrown away. The file came to 274 lines. `pnpm check`, the
  editor's 944 tests and the screenshots of `grammar`, `better-cards`, `comments` and `page` passed with no test or image changed.
- **`dictionary` needs `anki` for one thing**, the type for a part of speech.
- **The survey found two bugs**, under “Bugs found”. PR 1 fixes the one that a learner can meet.
- **The evals can check a refactor for free.** Each saved answer is filed under a hash of its request. `pnpm eval suggest` finds
  all 12 of its answers and `pnpm eval meanings` all 51, so a missing one means that a request changed. `check` has none saved,
  and `fill` lacks 20.

## Decisions

- **Nothing that the learner sees changes**, and neither does any request to Claude, except for what PR 1 fixes.
- **Moves and renames land first, each alone.** They touch the most files, so they would conflict with everything after them. Land
  each while no other PR is open, and change no behaviour in it. How many files import a module is no reason to leave it as it is.
- **Each later PR lands before the feature that builds on it:**
  - PR 5 before “The review step shows the cards” in `card-preview.md`.
  - PR 6 before “An example goes with its meaning” in `fill-in-with-claude.md` and “Choose your Hebrew level” in
    `fit-examples-to-the-learner.md`.
  - PR 10 before “Show the grammar as one line” and “Give Comments a row of its own” in `simplify-word-form.md`.
  - PR 11 before “No meaning twice” in `stop-claude-repeating-meanings.md`.
  - PRs 10 and 12 before “Offer tricky forms in one place” in `detect-tricky-forms.md`.
  - PR 14 before “Offer a check only for what the learner typed” in `fill-in-with-claude.md`.
  - PRs 15 and 16 before “Add many words at once” in `ready-made-word-sets.md`.
  - If a feature is ready first, it goes first, and the cleanup adapts.
- **What another plan already cleans up stays out of this one:**
  - `fill-in-with-claude.md` moves `improve()` and `suggest()` out of their components.
  - `detect-tricky-forms.md` replaces `TrickyFormsRow.svelte` and `PluralHints.svelte`.
  - `tell-same-english-words-apart.md` removes the Writing hint.

Looked at, and left alone:

- *Rejected: one helper for the searches in `deck-words.svelte.ts` and `reading-hint.svelte.ts`, because they do different things
  with an answer.*
- *Rejected: generating the constants that Python and TypeScript both hold, because a test that compares them is simpler. Only
  `OPTIONAL_CARD_TYPES` has none, and PR 15 adds it.*

## PR 1: Ask Claude only about the forms on the card

- `labeledNounForms` takes a `NounInputs`, which `completeNoun` makes without the hidden forms. Without a gender there are none,
  since the grammar doesn't show them yet.
- `labeledVerbForms` leaves out the past unless `holdsVerbPast`.
- The labels stay as they are, because Claude reads them and a new label would change every request.
- Tests, in `word-forms.test.ts`: a noun changed to feminine, a noun that is only plural, and a verb changed to pu'al.

## PR 2: Group the card package's files

`packages/card/src/` has 18 modules beside its folders, and the names don't say which belong together. Only moves, and the imports
they change:

- `note/` takes `to-note`, `from-note`, `compose`, `field-diff`, `changed-from` and `shown-fields`: a draft as a note, and back.
- `entry/` takes `prefill`, `entry-pick`, `own-entry` and `english-word`: what a dictionary entry fills in.
- `reading-hint/` takes `reading-hint` and `checks/homographs`. `checks/` is for what only advises the learner, and the
  homographs write the hint.
- `INPUT_NAMES`, `wordLabel` and `inputName` go from `inputs.ts` to `input-names.ts`, so that `inputs.ts` holds no text for the
  learner.
- In `packages/anki/src/`, `TextRun`, `ankiFieldAsLinesOfRuns` and `ankiFieldAsLines` go from `media.ts` to `field-lines.ts`.
- Each test moves with its module. `.claude/rules/packages.md` lists the new folders, and `writing-for-learners.md` covers
  `input-names.ts`.

## PR 3: Split `normalize.ts` into a folder

Its 148 lines answer four questions, and the name fits only some of them. They go to `packages/hebrew/src/spelling/`:

- `marks.ts`: the characters that don't decide which word it is, which are the points, the cantillation, the stand-ins for geresh
  and gershayim, and the direction controls. `hasNiqqud` and `withoutDirectionControls` go with them.
- `keys.ts`: `toComparisonKey`, `toLookupKey`, `toDefectiveKey`, and `spellsWord`, which compares two keys. The comment on
  `INDEX_SCHEMA_VERSION` stays with them. No key changes, so the version doesn't either.
- `pointed-text.ts`: `isSamePointedText`, `isSameReading`, `includesPointedText` and `uniquePointedText`.
- `ktiv-male.ts`: `hasConsonantalYodOrVav`, `hasUnwrittenYod` and `hasUnwrittenVav`, which only the dictionary asks.
- The tests split the same way. 42 files change an import.
- *Rejected: a `normalize/index.ts` that exports it all, because an import should say which of the four it needs.*

## PR 4: Move the parts of speech to the Hebrew package

- `PARTS_OF_SPEECH`, `PartOfSpeech` and `PlainPartOfSpeech` go from `note-type.ts` to `packages/hebrew/src/part-of-speech.ts`, beside
  `gender.ts` and `binyan.ts`. Those also hold what a field may say, as the deck spells it.
- `dictionary` then imports only `hebrew`, so `@anki-hebrew/anki` leaves its `package.json`, and `.claude/rules/packages.md` says so.
- `FIELDS` stays in `note-type.ts`, with its comment on what `Part of speech` holds.

## PR 5: Split the requests to the add-on by subject

`api/anki.ts` is the only file in `api/` with several subjects. Of the 32 files that import it, 19 want `LoadedNote`, and each part
of Settings wants its own two or three requests. The add-on already groups the same routes in folders, so the page's files take those names:

- `api/notes.ts`: `LoadedNote`, `OtherNote`, a word's cards, adding and saving, and storing media.
- `api/cards.ts`: the card types that are off, and the cards in the deck. The request in `card-preview.md` goes here.
- `api/set-up.ts`: whether Anki can take a word, the check-up and the study time.
- `api/anki-reads.ts`: `readOnlyAnki`, which `.claude/rules/editor.md` names.

## PR 6: Say “examples” for what Claude writes

“Suggest” once meant several fields, and now means only the examples. Claude also suggests meanings, so the name misleads.

- `SuggestRequest` becomes `ExamplesRequest`. `Suggestions`, an object with one optional list, becomes `Example[]`, empty when
  Claude has none to add.
- In `packages/card/src/ai/`, `suggest.ts` becomes `examples-request.ts`.
- In the editor's `ai/`, `suggest.ts` becomes `examples.ts`, `suggest-examples.ts` becomes `examples-prompt.ts`, and
  `askForSuggestions` becomes `askForExamples`.
- `CardEditor.suggest.test.ts`, the stub's `suggest` and the eval follow. `pnpm eval suggest` becomes `pnpm eval examples`, also
  in `fill-in-with-claude.md` and `fit-examples-to-the-learner.md`.

## PR 7: Say “entry” for what the dictionary finds

The type is `DictionaryCandidate`, in 29 files, while nearly every function and variable says “entry”: `pickedEntry`,
`onlyEntryFor`, `entryToAskWith`, `EntryPick.candidate`.

- `DictionaryCandidate` becomes `DictionaryEntry`, a lookup's `candidates` become `entries`, and `EntryPick.candidate` becomes
  `entry`.
- `Entry` in `packages/dictionary/src/entries.ts`, which is a row of the index, becomes `IndexedEntry`.

## PR 8: Say “learner”, and which words a card type is off for

- Comments call the same person “the human” 84 times and “the learner” 406 times. All say “the learner”.
- `cardTypesOff` means “off for new words”, which a comment repeats wherever it is passed on. It becomes `cardTypesOffForNewWords`,
  and those comments go. In `card_types.py`, `card_types_off` and `turn_card_type` get the same ending, which sets them
  apart from `turn_cards_in_deck`.
- **The config key `hebrewCardHelperCardTypesOff` stays**, because it is in learners' collections. The route stays too.

## PR 9: Say `wordPointed` for the word's niqqud

The word's own niqqud is `wordPointed` in the draft and among the note's fields, and `pointed` in everything made from them. Each
step between the two renames it, as `askForNoteCheck` does.

- It is `wordPointed` in `ExamplesRequest`, `MeaningsRequest`, `SpelledWord` and `meaningsImprovement`, in the props of
  `MeaningsSection` and `PluralHints`, and in the tests' `fillInputs`.
- An entry's, a reading's or a form's own niqqud stays `pointed`, as in `{ unpointed, pointed }`.
- Claude reads “With niqqud:” and never the name, so no request changes.
- *Rejected: `pointed` for both, because a past, an answer and an entry each have niqqud too, and the first two are already
  `pastPointed` and `answerPointed`.*

## PR 10: Split `CardEditor.svelte` by section

What stays is the draft, what Anki holds of it, the state that several sections share, and one tag for each section. That is about
275 lines.

- `grammar/GrammarSection.svelte` is the “Grammar” section: the link to Pealim, `GrammarInputs` and the box for `Forms`.
- `BetterCardsSection.svelte`, beside `CardEditor.svelte`, is “Make your cards better”, with the “More” row. What Claude last wrote
  examples for moves there too, since the section stays when a part of speech goes.
- `DictionaryCredit.svelte` is the footer that credits Wiktionary.
- `header/anki-setup.svelte.ts` asks whether Anki can take a word, and holds what to assume until it answers.
- `save/draft-blocker.ts` is a pure function for why the draft can't be saved yet.
- `MeaningsSection` works out a verb's prepositions itself, from the `lookup` it already has.
- *Rejected: moving the draft and what Anki holds to a module too, because this file would then only pass that
  module's parts along.*
- Tests: none change, since the component tests already cover what moves.

## PR 11: One state for whether a meaning is on the card

An `OfferedLine` has `checked: boolean` and `startedChecked?: true`, so a line can be off the card and also have started on it.
Three files have to strip one or both.

- One field takes their place: `onCard: 'no' | 'started' | 'chosen'`. A line that “started” is there only because the app put
  it there.
- `withoutCheck`, `UNCHECKED`, `STARTS_CHECKED` and the `startedChecked: _` destructuring go.
- `TypedLine` lists seven fields as `never` by hand. It derives them from `OfferedLine` instead, so that a new field can't be
  forgotten.
- Two pairs of functions in `claudes-wording.ts` have nearly the same names. `OtherWording` is for a meaning from Wiktionary, and
  `Rewording` for one that the learner worded. The first pair becomes `swappableDefinitionWording` and
  `withDefinitionWordingSwapped`, its type `DefinitionWording`, and its field `definitionWording`. *Rejected: one type for both,
  because a line can hold both at once.*
- A draft that the add-on kept needs no conversion, since `api/draft.ts` drops one from another build.
- Tests: the ones there cover each rule, so only the shape of their lines changes.

## PR 12: A list of tricky forms in the draft

A tricky form's text is in `edits.trickyForm1Prompt` and `edits.trickyForm1Answer`, and its images are in `media.promptImages`.
`edits` can also hold any of the note's fields, though only some have a text box.

- The draft gets `trickyForms`, a pair of `{ prompt, answer, images }`, since the note type has room for two. `promptImages` goes.
- `edits` can hold only `readingHint`, `forms` and `comments`.
- Only `to-note`, `from-note` and the ids that the save bar links to know a tricky form's field names.
- The components change only as much as the new shape needs, since `detect-tricky-forms.md` replaces two of them.
- Tests: `tricky-forms.test.ts` still owns how many forms a draft uses, and the `to-note` and `from-note` tests own the fields.

## PR 13: Share what the editor and the card package write twice

- **Labeled forms**: `forms.ts` has both `FormLine`, a pair, and `LabeledForm`, an object. `LabeledForm` stays, and `adjective.ts`
  then lists its forms once for the card and for Claude. A noun and a verb keep two lists, because Claude reads other labels than
  the card shows.
- **Rows paired with Anki's**: `Examples.svelte` and `MeaningsInput.svelte` both work out `began` and `pairing`. One `.svelte.ts`
  module in `ui/` does it for both.
- **Image searches**: `MediaRows.svelte` and `TrickyForm.svelte` both list a link for each search, or one grayed-out link. One
  component in `media/` does it for both.
- **Lists in English**: `quoted-list.ts` and `save-messages.ts` each make the same `Intl.ListFormat`. One is enough.
- **Callbacks**: `onclaudeoff`, `onnextcard` and others are optional all the way down, though the page always passes them. They
  become required, and wrappers such as `(access) => onclaudeoff?.(access)` go. `renderEditor` in the tests passes defaults.
- Tests: none new, except a module test for the pairing if the component tests don't already cover a row that moved.

## PR 14: Work out the save bar's buttons in one place

`SaveBar.svelte` has about ten values that say what each button is called, whether it shows and whether it leads. Four of them
ask separately whether the word is new. The markup then combines them again.

- A pure function in `save/` takes whether the word is new, whether Claude can check it, what changed, and where the save and the
  check stand. It answers with the buttons to show: each one's label, what a click does, whether it leads, and whether it asks Claude.
- The markup only lays them out. Cmd+Enter does what the leading button does, where today `onkeydown` decides again.
- **The button that opens a review stays mounted** when Claude answers or turns off, so that it keeps its focus. The same goes for the
  confirm button while a review is outdated.
- Tests: a table in a unit test, with a row for each state and its buttons. It replaces the component tests that check only a label.
  `CardEditor.check.test.ts` keeps one for each path, and the ones about focus.

## PR 15: Share what the add-on's modules write twice

- **Refusing a write**: `set_up.py`, `card_preview.py` and two places in `writes.py` each turn a `SetupProblem` into the same
  `LearnerFacingError`. One function beside `SetupProblem` does it.
- **A deck's own limits**: `check_up.py` and `study_time.py` both write `newLimit` and `reviewLimit`. One function in
  `deck_options.py` does it, beside `limits_in_use`, which reads them.
- **Numbers**: three checks in `writes.py` each remember that Python counts a bool as an int. One check in `request_checks.py` does.
- **Names**: `set_up/` has `set_up.py`, `setup_check.py` and `check_up.py`. `setup_check.py` becomes `setup_problem.py`, since it finds
  what stops Anki from taking a word.
- Test: `OPTIONAL_CARD_TYPES` in `card_types.py` is the same as in `card-types.ts`, as `test_dictionary.py` does for the index's
  version.

## PR 16: Move the checks of a write's request out of `writes.py`

- `writes.py` has 313 lines, and over 100 only check the shape of a request. They go to `notes/write_requests.py`, with `AddRequest`,
  `SaveRequest` and `OtherNote`. What is left is what changes the collection, which is what a reviewer has to read closely.
- `read_word_cards` stays, because it finds its note the same way, and the header already names it.
- `tests/contract/page-writes.json` is still the spec of both files, so no test changes.

## Bugs found

1. **Claude is asked about forms that the card doesn't have.** The draft keeps a form that the grammar hides, so that switching
   back loses nothing. `labeledForms` in `word-forms.ts` reads the draft as it is. Pick כלב, change its gender to feminine, and
   the request for examples still lists “feminine: כַּלְבָּה”. The same happens after “Only plural”, and with the past of a verb
   changed to pu'al or huf'al. An example that uses such a form also gets no warning. PR 1 fixes it.
2. **A comment in `from-note.ts` explains a line that is gone.** “No field holds the choice, so it is made again on each save” was
   about `noImage`, and now sits above `promptImages`. PR 12 removes it.

## Verification

Each PR runs what `AGENTS.md` asks for, and then:

- **The editor**: `pnpm test:screenshots` shows no changed image, in any PR.
- **Requests to Claude**: `pnpm eval suggest` (`examples` after PR 6) and `pnpm eval meanings`, without `--pay`, before and after PRs
  1 to 13. Neither should say that more need an answer. No PR here needs `--pay`.
- **The requests for a check**, which have no saved answers: no diff in `check-prompt.ts`, `note-text.ts` or `field-help.ts` beyond
  names and imports.
- **Moves**: `git diff -M --stat` shows PR 2's files as renames. Outside the files that PRs 3 to 5 split,
  they change only imports, two rule files and one `package.json`.
- **The add-on**: after PRs 8, 15 and 16, add a word, save it and open Settings under `just sandbox-anki`, without asking Claude.
