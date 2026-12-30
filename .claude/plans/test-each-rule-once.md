# Test each rule once

**Order**: PRs 1 to 10 in parallel, since they share few files, then PR 11. Before a feature changes an area, do that
area's PR.

## Context

Many rules are tested twice: once beside the code that holds them, and again by rendering the whole editor. This plan
goes through the existing tests one area at a time. Much of the overlap comes from moving code into a module: #465 gave
`recording-lookup.svelte.ts` 13 tests, and `CardEditor.forvo.test.ts` still tests the same rules.

### What was established

Measured on 2026-12-29, at #473.

- **Rendering the editor is most of the cost.** 398 tests render the whole editor or page, and take 36 of the 39 seconds
  that all the TypeScript tests take. The other 1,693 take under 3.
- **Over half of the rules tried are tested twice.** A throwaway script broke 34 rules in 10 modules, one at a time, and
  ran the tests that could notice:

  | What failed | Rules |
  | --- | --- |
  | Both the module's own tests and the editor's | 19 |
  | Only the module's own tests | 12 |
  | Only the editor's tests | 3 |
  | Nothing | 0 |

  The rules were picked by hand, so this shows a pattern, not a rate for the whole repo. Some of the 19 are fine: a
  test that Cancel stops a check also fails when stopping is broken.
- **Some tests check the wrong thing.** About 30 checks quote the fixed wording of a prompt. Another 15 look for a CSS
  class, such as `button-primary`, which screenshots already show.
- **The shared packages and the add-on look healthy**, going by the names of their tests. Neither was sampled.

## Decisions

### Which test owns a rule

- **`.claude/rules/tests.md` says**, under the same heading.
- **A module with no tests of its own can stay that way**, where the editor's tests cover it, as they do for
  `saving.svelte.ts` and `word-lookup.svelte.ts`.
- **A rule that only an editor test covers stays there.** *Rejected: moving every rule down to a unit test, because it
  rewrites tests that work, to save under a tenth of a second each.*

### How to go through the tests

- **With `/test-rigor`, by area, through every kind of test at once.** *Rejected: by kind of test,
  because the two copies of a rule are in different kinds, so no session would see both.*
- **One area is one PR and one session**, with at most about 2,800 lines of tests, or 3,100 in the packages. That leaves
  room to read the code they test.
- **A test goes only once breaking its rule makes another test fail.** The skill says how. *Rejected: a mutation testing
  library, because it is a new dependency for something done once an area.*
- **No target for how many tests go.** An area where little is wrong gets a small PR, or none.
- **These PRs change only tests, their helpers and guidance.** A bug found on the way gets a PR of its own.

### Prompts

- **A test that quotes a prompt's fixed wording goes**, by the rule in `tests.md`. No other test has to cover it, so
  there is nothing to break first.
- **What that gives up**: nothing but the review would notice a sentence deleted by accident, since the evals cost money
  and don't run in CI. *Rejected: quoting the wording in tests, because they fail on every reword, right or wrong.*

## PR 1 (done): Recordings and images

The clearest overlap. About 2,200 lines.

- **Tests**: `CardEditor.audio`, `.forvo`, `.images` and `.computer-voice`, with `recording-lookup`,
  `recording-messages`, everything in `lib/media/`, and in `card` `forvo-filename` and `checks/recording`.
- **Look first at**:
  - `CardEditor.forvo`: several downloads, a found recording removed, and a word with several readings. All three are also
    in `recording-lookup`.
  - `CardEditor.audio`: nine tests of which box a verb's recording lands in, beside the tables in `drop-target` and
    `forvo-filename`.
  - Two waits of 50 real milliseconds in `CardEditor.forvo`, to see that nothing happens.
- **Keep**: an unreadable Downloads folder and a recording gone before it is read, which only `CardEditor.forvo` covers.
- **Left for PR 11**: three tests still look for a CSS class, because no image shows the state: which box a dragged file
  lights up, in `CardEditor.audio` and `.images`, and the pulse while the voice speaks, in `.computer-voice`.
- **A trap for the other PRs**: a component test can pass for the wrong reason. Dropping `הלך.mp3` on “Past audio”
  passed with the box broken, because the file's name also sends it there. So break the rule for tests that stay, too.

## PR 2 (done): Saving, changes and Claude's check

About 2,200 lines.

- **Tests**: `CardEditor.saving`, `.check`, `.review`, `.changes`, `.no-claude` and `.links`, with `note-check`,
  `save-messages`, `changed-from` in `card`, and `changed-fields` and `card-types` in `anki`.
- **Look first at**:
  - `CardEditor.check`: reusing an answer, asking again after a change, and asking again after a failure. All three are
    also in `note-check`.
  - `CardEditor.changes`: five of its tests fail when one line of `changed-from` breaks.
  - Checks for `button-primary` in `.review` and `.no-claude`.
- **For PR 11**: keep `added`, `next-word-after-an-edit` and `ready-without-claude` in `save.screenshot.ts`. They are now
  all that shows which button of the save bar leads.

## PR 3 (done): The word and what is found for it

About 2,200 lines.

- **Tests**: `CardEditor.dictionary`, `.deck-check`, `.same-meaning` and `.other-readings`, with `lib/anki/`,
  `search-after-typing` and `links`, and in `card` `prefill`, `entry-pick` and `checks/homographs`.
- **Look first at**:
  - `CardEditor.dictionary`: five tests of filling only the blanks of a word being edited, beside `entry-pick` and
    `prefill`.
  - Checks for `text-amber-400` in `CardEditor.same-meaning`.
- **For PR 11**: keep `missing` and one of the others in `reading-hint.screenshot.ts`. `missing` is now all that shows
  when a hint turns amber.

## PR 4 (done): Parts of speech

About 2,500 lines.

- **Tests**: `CardEditor.parts-of-speech`, and in `card` `compose`, `inputs`, `from-note`, `to-note`, `word-forms`,
  `parts-of-speech/` and `checks/plural-hints`.
- **Look first at**: `CardEditor.parts-of-speech`, whose tests type a word and compare the note that is sent. `compose`
  and `inputs` already test most of those notes. One for each part of speech shows that its inputs are connected.
- **For PR 5**: “once the plural hint fills one”, in `CardEditor.variants`, repeats what the tests of an irregular plural
  in `CardEditor.parts-of-speech` do.
- **A trap for PR 6**: a select keeps showing what was chosen even when the choice never reaches the word. So check a
  preposition in the note that is sent, not in its select.

## PR 5 (done): The form, the page and Settings

About 2,800 lines.

- **Tests**: `CardEditor.test.ts`, `CardEditor.variants`, `.comments`, `.field-order`, `.loading` and `.first-word`, with
  `page.test.ts`, `settings/`, `header/`, `optional-fields`, `field-help`, `field-labels`, `lib/api/`, the rest of
  `lib/`, the hooks and `tests/setup.test.ts`, and in `card` `draft`, `variants`, `shown-fields`, `examples` and
  `checks/examples`.
- **Look first at**:
  - `page.test.ts`, the slowest file.
  - The second test in `tests/setup.test.ts`, which tests Vitest. The first guards a hard rule, so it stays.
- **Left where it is**: `page.test.ts` is still the only test of `wouldLeavePage`, in `drop-target`.
- **Two traps for the other PRs**:
  - A check that nothing happened can run before it would have. Break the rule for those tests too, and wait with
    `outlastTypingPause`.
  - Many parts of speech share the same help, so a test of which help shows has to compare text that differs.

## PR 6 (done): Claude's suggestions and meanings

About 2,600 lines.

- **Tests**: `CardEditor.improve-meanings`, `.suggest` and `.wiktionary-meanings`, with `claude-call` and `ask`, and in
  `card` `ai/` and `meanings/`.
- **Look first at**:
  - What `CardEditor.suggest` and `.improve-meanings` each say of a failed call and of an answer with a message, beside
    `claude-call`.
  - Three tests in `ask` that differ only in which question they ask.
- **For PR 7**: `ask` no longer reads the prompts it sends, except the check's. So `suggest` and `meanings` each keep
  the test that their prompt is sent.
- **For PR 11**: keep `claude-combined-meanings` in `meanings.screenshot.ts`. It is all that shows the list of
  definitions that Claude combined.

## PR 7 (done): Claude's prompts

About 1,300 lines, by the rule under “Prompts”.

- **Tests**: `suggest`, `check-prompt`, `check`, `meanings`, `note-text` and `verb-prepositions` in `lib/ai/`, and the
  graders' tests in `evals/`.
- **Look first at**: the group “for the examples” in `suggest`, and the last test in `check-prompt`.
- The prompts don't change, so no eval has to run.
- **The snapshot of a verb's whole prompt for its meanings went too**, since it was all fixed wording. A test now checks
  that every rule in `meaning-rules.ts` reaches the prompt of its part of speech.

## PR 8 (done): The shared packages and the site

About 3,100 lines, most of them tables that read fast.

- **Tests**: `hebrew`, `dictionary`, `claude`, the site's, and what PR 2 leaves of `anki`.
- **Look first at**: 21 partial matches in `lookup`, in `dictionary`.
- **Two traps for the other PRs**:
  - `toMatchObject` passes when the answer holds a field it shouldn't, such as a misspelled `unpointed`. To check one part
    in full, use `toHaveProperty`.
  - Hebrew is the same in NFC and NFD. To test that the order of combining marks doesn't matter, write them out of order.

## PR 9 (done): The add-on's requests

About 1,900 lines.

- **Tests**: `test_api`, `test_bridge`, `test_server`, `test_writes`, `test_anki_reads`, `test_card_types`,
  `test_claude_key`, `test_claude_pass_through`, `test_dictionary`, `test_draft` and `test_forvo`, with `test_page`,
  `test_settings` and `test_web_exports` in `gui/`.
- **Look first at**: `test_server`, where the sandbox answers a request of each kind over HTTP. It needs one that gives
  JSON, one that gives a file and one that fails at once or in the background.
- **For PR 10**: no test resets the sandbox to a scenario that names a missing fixture, which `server.py` answers with
  a 400.
- **A trap for PR 10**: the `ask` fixture turns errors into answers itself, so a test that uses it can't notice when
  `bridge.py` or the sandbox's `server.py` stops doing so.

## PR 10 (done): The add-on's set-up and sandbox

About 2,300 lines.

- **Tests**: everything else in `apps/addon/tests/`.

## PR 11: Screenshots

- **Go through the 120 or so scenes in `apps/editor/e2e/`, one spec at a time**, by the rule in `editor.md`: a state that
  differs from another only in its words needs a component test, not an image.
- **Look first at** `save.screenshot.ts`, which has the most scenes.
- Last, because PRs 1 to 5 drop checks of CSS classes, and an image has to show each of those states.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- PRs 9 and 10: also `pnpm build`, then `just lint && just check && just test`.
- PRs 1 to 5 and 11: also CI's Screenshots job, with no image changed by PRs 1 to 5.
- Every PR: its description lists each test removed, the rule broken to prove it, and the test that failed. It gives the
  number of tests and their time, before and after.
