# Clean up the code

**Order**: PRs 1 and 2 in sequence, then PRs 3 to 7 in parallel.

## Context

I added many features in December, and the plans here will add many more. This pass makes the code they build on easier to
change: one name for each thing, one place for each rule, and types that can't hold a state that makes no sense.

The code is in good shape, so this is a list of specific fixes and not a redesign.

### What was established

Surveyed on 2026-12-31, at #546:

- **What was read**: all the source of `packages/`, the editor's `src/lib/` outside `components/`, the scripts of its larger
  components, and most of `hebrew_editor`. The site, `hebrew_editor_dev`, the smaller components and the tests were only skimmed.
- **No comment or doc names a file that is gone**, and no Python function is unused.
- **The save bar changes often.** In three weeks, 37 commits changed `SaveBar.svelte`.
- **The survey found a comment that explains a line that is gone**, under “Bugs found”.
- **The evals can check a refactor for free.** Each saved answer is filed under a hash of its request. `pnpm eval examples` finds
  all 12 of its answers and `pnpm eval meanings` all 54, so a missing one means that a request changed. `check` has none saved,
  and `fill` lacks 20.

## Decisions

- **Nothing that the learner sees changes**, and neither does any request to Claude.
- **Moves and renames land first, each alone.** They touch the most files, so they would conflict with everything after them. Land
  each while no other PR is open, and change no behaviour in it. How many files import a module is no reason to leave it as it is.
- **Each later PR lands before the feature that builds on it:**
  - PR 4 before “Offer tricky forms in one place” in `detect-tricky-forms.md`.
  - PR 6 before “Offer a check only for what the learner typed” in `fill-in-with-claude.md`.
  - PR 7 before “Add many words at once” in `ready-made-word-sets.md`.
  - If a feature is ready first, it goes first, and the cleanup adapts.
- **What another plan already cleans up stays out of this one:**
  - `fill-in-with-claude.md` moves `improve()` and `writeExamples()` out of their components.
  - `detect-tricky-forms.md` replaces `TrickyFormsRow.svelte` and `PluralHints.svelte`.
  - `tell-same-english-words-apart.md` removes the Writing hint.
- **The word's own niqqud is `wordPointed` everywhere.** An entry's, a reading's or a form's own stays `pointed`, as in
  `{ unpointed, pointed }`.

Looked at, and left alone:

- *Rejected: one helper for the searches in `deck-words.svelte.ts` and `reading-hint.svelte.ts`, because they do different things
  with an answer.*
- *Rejected: moving the draft and what Anki holds out of `CardEditor.svelte` to a module, because the file would then only pass that
  module's parts along.*
- *Rejected: generating the constants that Python and TypeScript both hold, because a test that compares them is simpler.*

## PR 1 (done): Say “entry” for what the dictionary finds

The type is `DictionaryCandidate`, in 29 files, while nearly every function and variable says “entry”: `pickedEntry`,
`onlyEntryFor`, `entryToAskWith`, `EntryPick.candidate`.

- `DictionaryCandidate` becomes `DictionaryEntry`, a lookup's `candidates` become `entries`, and `EntryPick.candidate` becomes
  `entry`.
- `Entry` in `packages/dictionary/src/entries.ts`, which is a row of the index, becomes `IndexedEntry`.
- `candidate.ts` becomes `dictionary-entry.ts`, and the tests' `candidates.json` becomes `entries.json`, which
  `pnpm entries:update` writes.

## PR 2 (done): Say “learner”, and which words a card type is off for

- Comments call the same person “the human” 84 times and “the learner” 406 times. All say “the learner”,
  except where the person is me, as in the hook on AnkiConnect and the dictionary's download. Those say “I” or “my”.
- `cardTypesOff` means “off for new words”, which a comment repeats wherever it is passed on. It becomes `cardTypesOffForNewWords`,
  and those comments go. In `card_types.py`, `card_types_off` and `turn_card_type` get the same ending, which sets them
  apart from `turn_cards_in_deck`. The page's `fetchCardTypesOff` and `turnCardType` get it too.
- **The config key `hebrewCardHelperCardTypesOff` stays**, because it is in learners' collections. The route stays too.

## PR 3 (done): One state for whether a meaning is on the card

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

## PR 4 (done): A list of tricky forms in the draft

A tricky form's text is in `edits.trickyForm1Prompt` and `edits.trickyForm1Answer`, and its images are in `media.promptImages`.
`edits` can also hold any of the note's fields, though only some have a text box.

- The draft gets `trickyForms`, a pair of `{ prompt, answer, images }`, since the note type has room for two. `promptImages` goes.
- `edits` holds `readingHint`, `forms` and `comments`, and always all three. So a text that is typed and then emptied counts as no
  change, as it does in a tricky form.
- Only `to-note`, `from-note` and the components that label a tricky form's boxes know its field names, from `TRICKY_FORM_FIELDS`.
- `TextField` takes one field's text and not all of `edits`, and `setEdit` goes. `fillTrickyForm` shows the form that it fills in.
- The components change only as much as the new shape needs, since `detect-tricky-forms.md` replaces two of them.
- Tests: `tricky-forms.test.ts` still owns how many forms a draft uses, and the `to-note` and `from-note` tests own the fields.

## PR 5 (done): Share what the editor and the card package write twice

- **Labeled forms**: `forms.ts` has both `FormLine`, a pair, and `LabeledForm`, an object. `LabeledForm` stays, and `adjective.ts`
  then lists its forms once for the card and for Claude. A noun and a verb keep two lists, because Claude reads other labels than
  the card shows.
- **Rows paired with Anki's**: `Examples.svelte` and `MeaningsInput.svelte` both work out `began` and `pairing`. One `.svelte.ts`
  module in `ui/` does it for both.
- **Image searches**: `MediaRows.svelte` and `TrickyForm.svelte` both list a link for each search, or one grayed-out link. One
  component in `media/` does it for both.
- **Lists in English**: `quoted-list.ts` and `save-messages.ts` each make the same `Intl.ListFormat`. One is enough.
- **Callbacks**: `onclaudeoff`, `onnextcard` and others are optional all the way down, though the page always passes them. They
  become required. Wrappers such as `(access) => onclaudeoff(access)` stay where a `create…` module takes the callback, because
  Svelte warns about a prop that is read only once. `renderEditor` in the tests passes defaults.
- Tests: none new, except a module test for the pairing if the component tests don't already cover a row that moved.

## PR 6: Work out the save bar's buttons in one place

`SaveBar.svelte` has about ten values that say what each button is called, whether it shows and whether it leads. Four of them
ask separately whether the word is new. The markup then combines them again.

- A pure function in `save/` takes whether the word is new, whether Claude can check it, what changed, and where the save and the
  check stand. It answers with the buttons to show: each one's label, what a click does, whether it leads, and whether it asks Claude.
- The markup only lays them out. Cmd+Enter does what the leading button does, where today `onkeydown` decides again.
- **The button that opens a review stays mounted** when Claude answers or turns off, so that it keeps its focus. The same goes for the
  confirm button while a review is outdated.
- Tests: a table in a unit test, with a row for each state and its buttons. It replaces the component tests that check only a label.
  `CardEditor.check.test.ts` keeps one for each path, and the ones about focus.

## PR 7 (done): Move the checks of a write's request out of `writes.py`

- `writes.py` has 309 lines, and over 100 only check the shape of a request. They go to `notes/write_requests.py`, with `AddRequest`,
  `SaveRequest` and `OtherNote`. What is left is what changes the collection, which is what a reviewer has to read closely.
- `read_word_cards` stays, because it finds its note the same way, and the header already names it.
- `tests/contract/page-writes.json` is still the spec of both files, so no test changes.

## Bugs found

1. **A comment in `from-note.ts` explains a line that is gone.** “No field holds the choice, so it is made again on each save” was
   about `noImage`, and now sits above `promptImages`. PR 4 removed it.

## Verification

Each PR runs what `AGENTS.md` asks for, and then:

- **The editor**: `pnpm test:screenshots` shows no changed image, in any PR.
- **Requests to Claude**: `pnpm eval examples` and `pnpm eval meanings`, without `--pay`, before and after PRs 1 to 5.
  Neither should say that more need an answer. No PR here needs `--pay`.
- **The requests for a check**, which have no saved answers: no diff in `check-prompt.ts`, `note-text.ts` or `field-help.ts` beyond
  names and imports.
- **The add-on**: after PRs 2 and 7, add a word, save it and open Settings under `just sandbox-anki`, without asking Claude.
