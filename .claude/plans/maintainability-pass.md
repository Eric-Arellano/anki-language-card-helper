# Maintainability pass before the next features

## Context

Most of the plans here change the same few files, and those files already do several jobs each. This pass splits
them first, along the lines the plans are heading, so that each feature adds or deletes a piece of its own.

It follows two finished passes, one on the TypeScript and one on the add-on. Their plans are in git's history.
“Decisions” says where this one goes against them.

### What was established

Read on 2026-12-29, at #444.

- **There is little copied code.** The import rules hold, and the names are mostly good. A script that looked for
  the same six lines in two places found four pairs, all lists of fields or props. What repeats is ideas: how to
  search while someone types, how to ask Claude, and what Anki holds.
- **The big files grow fast, and splitting them didn't last.** No rule says where new state goes, so it lands in
  the component:

  | File | After its last split | Now |
  | --- | --- | --- |
  | `CardEditor.svelte` | 448 lines, December 24 | 573 |
  | `SaveBar.svelte` | 382 lines, December 24 | 440 |
  | `set_up.py` | never split, 168 on December 26 | 307 |
  | `test_set_up.py` | never split, 85 on December 26 | 914 |

- **One generic component draws every field.** `FieldGroup.svelte` takes 13 props and has a branch for each field
  that differs. The plans make every field differ: one goes, one gets a draft and a section, and one gets Claude's
  button.
- **Loose data models have caused three bugs.** I reproduced each in a test, since deleted:
  - **A recording can end up on the wrong word.** The draft keeps that a recording came from Downloads, but
    only `AudioInput.svelte` knows for which spelling. Once a closed window or a restart brings a word back,
    typing another word keeps the first one's recording. “Remove” doesn't work either, because the same
    recording attaches itself again.
  - **A word just added is reported as a duplicate of itself.** `CardEditor.svelte` tells `DeckCheck.svelte`
    which note it opened with, not which one Anki holds now. After “Add to deck”, changing the root shows
    “Already in your deck: edit it instead?” about that same word.
  - **An adjective is offered a noun's forms.** `PrefillChoices` has one `feminine` for both. Pick the noun כלב
    while editing an adjective, and כַּלְבָּה is offered as the adjective's feminine.

### What to land before each feature

| Feature | PRs |
| --- | --- |
| Type words in English | 6, 7, 13, 25 |
| Draft the Reading hint | 6–8, 10–12, 14, 15, 18 |
| Tell same English words apart | 6, 10, 11, 18, 23, 25 |
| Choose cards per word, and preview them | 2, 14, 15, 22–24 |
| Put a word's optional parts in one section | 8, 10–12, 16 |
| Word sets | 8, 13, 14, 18, 19, 22, 24 |
| Check Anki's set-up in Settings | 20–22 |

PRs 1 to 17 mostly share files, so they land in order. The rest are four sets that can go at any time, or in another
session: 18 and 19, 20 to 24, 25, and 26. The one overlap is PR 10, which edits tests that PR 20 moves and the stub that
PR 24 rewrites.

## Decisions

### What may change

- **Only PRs 1, 2, 3 and 10 change what the app does**, each only as it says. In every other PR, the existing
  tests change only in their imports, names and files, and no screenshot changes.
- **Within a section, fields keep the order of our note type**, which is their order in Anki too. A test holds the two
  together.
- **Moving a field by hand in Anki no longer moves it in the card helper.** Today it does, within its section, and
  nothing tells a learner so. *Rejected: keeping that, because every section would still have to be built from a list,
  by one generic component.*

### How files are split

- **A file is split by subject, not by length**, as the last two passes decided. *Rejected: a lint rule on file
  length, because a long file about one thing is fine.*
- **A field or a section that behaves differently gets a component of its own**, so that removing a field deletes a
  file.
- **State with rules of its own gets a `.svelte.ts` module** beside the component that uses it, tested without
  rendering the editor, as `ai/note-check.svelte.ts` is. `CardEditor` only wires sections together.
- **PRs 11 and 12 put those two rules in `.claude/rules/editor.md`**, so that the files don't grow back.
- **Moves and renames go in a commit of their own, with `git mv`**, so the review shows only what changed.
- **A PR that moves something another plan names updates that plan too.** Each PR below says which.

### What this reopens

- **The Word section leaves `CardEditor`.** On December 14 it stayed, because the pick feeds Meanings, Grammar and
  the hints, so a component would mostly pass props through. In PR 13 a module holds the pick, and the
  other sections read it there.
- **`prefill.ts`, `source.ts` and `ai/meanings.ts` in `card` are split after all.** The TypeScript pass said that
  each does one thing. But each has parts that change for different reasons: the rules of each part of speech, a word's
  root and its spelling, and what Claude is asked and what its answer does.

## PR 1: Remember which spelling a recording was found for

- In `packages/card/src/attachments.ts`, `foundInDownloads?: true` becomes `foundFor?: string`, the spelling.
  `AudioInput.svelte` drops its own `foundFor`, so a restored word still knows.
- `declinedFor` stays in the component. It only matters while the learner looks at the box.
- Tests, each on a restored word: typing another word drops the recording, and “Remove” keeps it removed.

## PR 2: Hold what Anki has in one value

- In `CardEditor.svelte`, one `inAnki: { note, draft } | undefined` replaces `heldNote`, `baseline` and
  `marked`, which each save has to keep in step. Without a note, the draft is compared with a blank one.
- What asks whether the word is in the deck reads `inAnki`: the note that `DeckCheck` and the same-meaning
  search leave out, and whether a Wiktionary pick fills only blanks. After an add, a pick then no longer
  replaces what the learner typed.
- What asks how the editor was opened keeps reading the `note` prop, renamed `openedNote`: the page's title,
  the first focus, and the help for a new word.
- One more visible change: “Not in the deck yet.” goes away once the word is added.
- Tests: after an add, a changed root doesn't list the word itself, and a pick keeps the learner's inputs.
  Screenshots of `save` and `word`.

## PR 3: Offer each part of speech only its own choices

- `PrefillChoices` takes the shape of the inputs: the word's own choices, then `noun`, `verb` and `adjective`,
  each typed from that part's inputs. An adjective then can't be given a noun's forms.
- `prefillBlanks` names about 15 inputs by hand. One function over an object's keys replaces them. The gender
  with “plural only”, and the infinitive with its niqqud, fill in as pairs, so they keep rules of their own.
- `NounInputs`, `VerbInputs` and `AdjectiveInputs` each take only their own choices.
- Tests: a noun's entry picked for an adjective, and the same word then switched to a noun, which offers them.

## PR 4: Say which spelling of the past is which

- A verb's `past` holds the spelling with niqqud, while a word's plain `word` holds the one without. So `past`
  becomes `pastPointed`, like `wordPointed` and `answerPointed`, in the inputs, the draft and the choices.
- `unpointedPast` keeps its name. *Rejected: calling it `past`, to match `word`, because the name would then
  mean the opposite of what it means today, and a missed use would still typecheck.*

## PR 5: Give each part of speech one file

- `noun.ts`, `verb.ts` and `adjective.ts` in `parts-of-speech/` already compose a part's fields and read them back.
  Each also takes how a dictionary entry fills the part in, what is still missing, and how its forms are labelled.
- `prefill.ts`, `inputs.ts`, `compose.ts` and `forms.ts` keep one `switch` each, which only calls these.
- The comment on why a verb goes by its infinitive moves to `verb.ts`.

## PR 6: Keep a sense's rules with the dictionary

- `packages/card/src/checks/meanings.ts` moves whole to `packages/dictionary/src/senses.ts`, with its test. It
  imports nothing, and only `same-meaning-notes.ts` uses it.
- `type-words-in-english.md` and `tell-same-english-words-apart.md` each plan this move, and drop it.
  `draft-the-reading-hint.md` adds to the file, and changes its path.

## PR 7: Search once typing pauses, in one place

- A new `lib/search-after-typing.svelte.ts` has `searchAfterTyping(query, ask)`. It calls `ask` with the query
  once typing pauses, searches again only when the query's value changes, and searches nothing for
  `undefined`.
- It replaces four copies: three in `CardEditor.svelte` and one in `DeckCheck.svelte`. Three of them
  turn the query into a string by hand, and two carry a comment about which values are safe to read. That rule
  moves into the function.
- `AudioInput.svelte` keeps calling `afterTypingPauses`, since it also looks again when the window gets focus.
- Unit tests: an equal query in a new object, a newer query while an older one waits, and no query.

## PR 8: Ask Claude in one place

- A new `ai/asking.svelte.ts` has `createAsking`, which holds where one request stands: asking, answered with a
  message, or failed. It also reports when Claude turns off. The `Asking` type moves there from
  `ClaudeButton.svelte`.
- `SuggestButton.svelte` and `MeaningsSection.svelte` use it. Each keeps its own rule for when an answer comes
  too late, because the two differ.
- What an answer changes stays in pure functions in `card`. Word sets can then run the same steps on a word that
  isn't open.
- `note-check.svelte.ts` stays apart. It also stops a check that is running and reuses one already paid for.
- Unit tests: an answer, an answer with a message, a failure, and one that turns Claude off.

## PR 9: Share the page's small pieces

- `ui/NewTabLink.svelte` replaces the `target` and `rel` written out for ten links in seven files.
- `ui/Spinner.svelte` replaces three, which differ only in color.
- `problem.ts` gains `Failure`, what couldn't be done and why, with the function that makes one. The save bar,
  Claude's settings and the study time each declare that shape, and two of them repeat the function.
- The choice that looks like a chip, in `ChoiceChips.svelte` and `StudyTimeSettings.svelte`, becomes one class
  beside `chip`.

## PR 10: Separate the editor's fields from Anki's

- `FIELDS` in `packages/anki/src/note-type.ts` keeps what Anki knows: each field's name, description, direction and
  whether it is collapsed.
- `packages/card/src/shown-fields.ts` says which fields each part of speech shows, in the order of `FIELDS`.
  `to-note.ts`, `from-note.ts` and the editor read it.
- `lib/field-labels.ts` in the editor has the labels, since nothing else shows them.
- `group`, `FIELD_GROUPS` and `shownFieldGroups` go. Until PR 12, `CardEditor` lists each section's fields itself.
- `fieldOrder` goes from the add-on's `setup_check.py`, from the page and from `tests/contract/page-reads.json`, for the
  reason in “Decisions”.
- Update `optional-parts-in-one-section.md`, which names `FIELD_GROUPS`.

## PR 11: Give each field a component of its own

- `fields/Field.svelte` is the frame they share: the label, “Suggested”, the help, and the IDs that tie them to the
  input. `fields/TextField.svelte` is the frame around a textarea.
- `WritingHint.svelte` and `ReadingHint.svelte` each add the list under their box, `Examples.svelte` has the rows of
  examples, and `Variant.svelte` has a prompt, its images and its answer. The rest are plain text fields.
- `FieldGroup.svelte` goes. Its grid stays around the fields of a section, so that two textareas side by side still
  line up.
- “Remove the Writing hint” in `tell-same-english-words-apart.md` then deletes one file here.

## PR 12: Give each optional part a section of its own

- `HintsAndExamples.svelte`, `UnusualVariants.svelte` and `Comments.svelte` in `fields/` replace the loop over groups in
  `CardEditor`, with its two snippets.
- A new `fields/optional-fields.svelte.ts` decides which variants and comments show, which wait behind a button,
  and which field to focus after a click. The comment that explains them goes along.
- `suggested` stays in `CardEditor`, because undoing a pick can take the section away, and it has to outlast that.
- `optional-parts-in-one-section.md` then moves these pieces into one section, and has the examples wait in the same
  module. Update the names there.
- Unit tests for what the comment promises: a field shows once it holds text, stays once emptied, and shows
  if Anki holds it. A component test checks that each section's fields come in the order of `FIELDS`.

## PR 13: Move the word's lookup out of `CardEditor`

- A new `word/word-lookup.svelte.ts` holds what the word is looked up by, the answer, the picked entry and its
  choices. It has `pick`, `unpick` and `retype`, and the words to search the deck for.
- `word/WordSection.svelte` shows it. Meanings, Grammar and the hints read the pick from the module.
- `CardEditor.svelte` should come to about 300 lines: the draft, what Anki has, and one tag per section.
- `type-words-in-english.md` then changes how the module looks a word up, not the editor. Update the names there.
- Unit tests: a pick and its undo, another word typed after a pick, a spelling that still fits, and English letters.

## PR 14: Move saving out of the save bar

- A new `save/saving.svelte.ts` holds where a save stands, and what moves it on: review, check only, confirm, add, save
  and load again. `Saving` stays one union.
  *Rejected: a value for the review and another for the outcome, because the bar shows only one at a time, and two
  values could disagree.*
- `add` and `save` become one function. They differ only in the request, the outcome's name and the sentence for a
  failure.
- The module is given Claude's check rather than making it, since word sets has the form's own button share the check.
- `draft-the-reading-hint.md` has adding wait for a search, and the plans on cards send more with each save. All of that
  goes here.
- Unit tests: a duplicate, a word changed in Anki, a failure, an edit while Anki saves, and a check that finds nothing.

## PR 15: Split what the save bar shows

- `save/CheckButton.svelte` is a button that shows what a check costs, and the shortcut where it has one. It
  replaces four copies of that markup, and the four IDs that tie each button to its cost.
- `save/SaveOutcome.svelte` is what the bar says outside a review: what came of a save, what is still needed,
  or what will change.
- The `partOfSpeech` prop goes, since `word.draft` has it.
- Keep the first button the same element when Claude turns off, so it doesn't lose focus.

## PR 16: Move the recording's lookup out of its box

- A new `components/media/recording-lookup.svelte.ts` holds what Downloads has for the spelling, how the spelling is
  read aloud, and which find the learner turned down. `AudioInput.svelte` shows it, and takes files.
- What an empty box says, such as “Without a recording, Anki will read the word aloud.”, moves from
  `AudioInputs.svelte` to a pure `lib/recording-messages.ts`.
- Unit tests: one download and several, a spelling with two readings, an answer that comes too late, and each message.

## PR 17: Split `attach.ts` by subject

Moves only. Its header says it is the one intake for media, but it does two more things.

- `media/attach.ts` keeps turning files into attachments.
- `media/show.ts` takes pointing an `<img>` or `<audio>` at an attachment or a download.
- `media/drop-target.ts` takes which box a paste or a drop is for.

## PR 18: Write each of Claude's prompts in parts

- `ai/suggest.ts` asks for three fields in one request, and the plans take two of them out. So the examples, the
  Writing hint and the Reading hint each get a file with what the prompt says of the field, its part of the answer, and
  the guard on it. `suggest.ts` puts them together.
- `ai/check.ts` splits in three: the note as Claude reads it (`note-text.ts`), the prompt (`check-prompt.ts`), and the
  answer with its guards.
- **No prompt changes by a character.** A throwaway script writes out the prompt of every case in `evals/` before and
  after, and the two must be identical. That way no eval has to run, and it costs nothing.
- Update `tell-same-english-words-apart.md`, `draft-the-reading-hint.md` and `word-sets.md`, which name both files.

## PR 19: Split asking for meanings from using the answer

- `packages/card/src/ai/meanings.ts` becomes `ai/meanings-request.ts`, on what to ask and whether an answer still
  fits, and `ai/improved-meanings.ts`, on turning the answer into lines. Its test splits the same way.
- With PR 6, only the prompt's file is still called `meanings.ts`, of the three today.

## PR 20: Split the tests of `set_up.py`

Moves only, before PR 21 changes the code.

- `test_set_up.py` keeps the first word and the decks made again. Three files take the rest:
  `test_template_updates.py`, `test_imported_deck.py` with FSRS, and `test_setup_check.py`.
- What they share goes in `hebrew_editor_dev/testing/`, since test files can't import each other.

## PR 21: Give deck options a module of their own

- A new `deck_options.py` has how a deck gets a preset, its daily limits, and how FSRS turns on:
  - from `set_up.py`: `Preset`, `give_preset`, `turn_on_fsrs` and their helpers;
  - from `study_time.py`: `DailyLimits`, `REVIEWS_PER_NEW_CARD` and `limits_in_use`.
- `set_up.py` keeps what to do and when, including `PRESETS` and the promises in its docstring, and comes to
  about 200 lines. `study_time.py` keeps the choices.
- `deck_options.py` imports neither of them, so there is no import cycle.
- `anki-set-up-and-study-time.md` needs both `_give_preset` and `_limits_in_use`, which are private to two modules
  today. Update the names there.

## PR 22: Check each request where it is answered

The plans add about eight requests.

- `route` in `api.py` stays one `match`, and does nothing but route. *Rejected: a dictionary of routes, because the
  `match` already reads as a table, and the typechecker follows it.*
- An answer may be just the value for the page. One place makes it a response, so most of the 15 places in `api.py`
  that say “OK” go. An answer with headers, a change to the collection or another status is still an `ApiResponse`.
- The module that does the work says what its request may hold, as `writes.py`, `study_time.py` and `dictionary.py`
  do. So `card_types.py`, `claude_key.py`, `forvo.py` and `anki_reads.py` take theirs from `api.py`.
- `.claude/rules/python.md` gains that rule.

## PR 23: Keep `writes.py` to notes

- `AddRequest` and `SaveRequest` are dataclasses, each made by the function that checks a request's body. `add_note` and
  `save_note` then start with a request that is known to be sound. Today each opens with that check, and much of it is
  the same.
- Storing media moves to `media.py`, and suspending cards to `card_types.py`.
- `choose-cards-per-word.md` and `tell-same-english-words-apart.md` each add to what a save sends. They add a field to
  the dataclass, with its check. Update the names there.

## PR 24: Answer from a table in the stub add-on

- `stub-addon.ts` answers the editor's component tests through a chain of `if`s. It becomes a table by method and
  path, in the order of `api.py`, so a new request is one more line.
- What Anki finds moves to a `testing/stub-anki.ts`, and the functions that read back what was asked to
  `testing/requests-made.ts`.

## PR 25: Split how a Wiktionary line is read

- `packages/dictionary/src/source.ts` keeps `readEntry` and the repair of a spelling. The shape of a line moves to
  `source-line.ts`, which ends the circle between `source.ts` and `source-forms.ts`.
- Roots move to `source-roots.ts`. That includes choosing between a category's root and a conjugation's, which
  `writeEntries` in `build.ts` does today between two database writes. It becomes a pure function with tests on real
  lines.
- `writeEntries` then only writes rows, before two plans add to it.
- Build the index before and after, and compare every row. They must be the same, so `INDEX_SCHEMA_VERSION` stays.

## PR 26: Split the showcase by where its pictures go

- `e2e/showcase.ts` is 504 lines, and nearly every plan adds a picture. It splits into the card helper's pictures and
  the cards', and `lib/site-pictures.ts` has how one is taken and where it is saved, which `showcase-cards.ts`
  repeats.
- `showcase-cards.ts` becomes `showcase-try-cards.ts`, after the `try-cards.json` that it writes, since “cards” would
  now mean two things. Update the `refresh-showcase` skill.
- `pnpm showcase` takes the same pictures under the same names.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job.
- PRs 10, 20, 21, 22, 23 and 25: also `pnpm build`, then `just lint && just check && just test`. PR 20 has the same
  number of tests before and after.
- PRs 1, 2 and 3: see each new test fail before the fix.
- In `just sandbox-anki`, Claude is real and costs money, so add each word with “Add without check”.
- PR 1, in `just sandbox-anki`: with a Forvo download for one word, type the word, close the window, open it
  again, and type another word. The recording goes.
- PRs 11 to 13, in `pnpm sandbox claude-suggest-sefer`: make a noun, a verb and an adverb with only the keyboard, and
  undo a pick after Claude has suggested something.
- PRs 14 and 15, in `pnpm sandbox`: add a word, change it and save, check only, add one that is already in the deck, and
  do it all with the keyboard.
- PR 16, in `just sandbox-anki`: download a recording in another tab, and come back to the card helper.
- PR 21, in `just sandbox-anki`: add a first word, and look at both decks' options in Anki.
- PR 23, in `just sandbox-anki`: add a word with Listening off, and take it back with one Undo.

## Left out

- **A `kind` on each line of the meanings.** `isOffered` is the only code that tells the two apart, and the types
  already refuse a mix.
- **`MeaningsInput.svelte`.** Each line already has a component, `MeaningRow.svelte`, which is where the plans' new
  lines go.
- **`+page.svelte`.** It is short. Word sets hides the form a second way, so that is when to see what the two share.
- **The long tests and eval cases.** They are lists of cases, one subject to a file.
- **A place for a second language.** `spanish-addon.md` is still an idea, so its needs would be a guess.
