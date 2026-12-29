# Test each rule once

## Context

Many rules are tested twice: once beside the code that holds them, and again by rendering the whole editor. This plan
puts the rule against that where agents see it, then goes through the existing tests one area at a time.

### Why it happened

- **The guidance was there, but out of sight.** `AGENTS.md` said not to re-test what carries its own guarantee until
  #275 moved that to `.claude/rules/tests.md`. That file loads only once an agent opens a test. An agent that writes a
  plan, or a new test file, may never see it.
- **Moving code copied its tests.** The maintainability pass asked for unit tests of each new module, and for the
  existing tests to stay as they were. So #465 gave `recording-lookup.svelte.ts` 13 tests, and
  `CardEditor.forvo.test.ts` still tests the same rules.
- **Nothing says which kind of test to write.** `editor.md` does so for screenshots alone.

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

- **Each rule is tested once, by the cheapest test that can state it.** A test further out checks only that the parts are
  connected: that a click reaches the module, and that its answer shows.
- **The question to ask of an editor test**: if the module under it were certainly correct, could this test still fail? If
  not, it tests the module again.
- **When code moves to a module, the tests of its rules move too, or the module gets none.** `saving.svelte.ts` and
  `word-lookup.svelte.ts` have none, and that is fine.
- **A rule that only an editor test covers stays there.** *Rejected: moving every rule down to a unit test, because it
  rewrites tests that work, to save under a tenth of a second each.*
- **Two kinds of overlap are on purpose**: both sides of `tests/contract/`, and the hard rules in `AGENTS.md` on my Anki,
  the key and the network.

### How to go through the tests

- **By area, through every kind of test at once.** *Rejected: by kind of test, because the two copies of a rule are in
  different kinds, so no session would see both.*
- **One area is one PR and one session**, with at most about 2,800 lines of tests, or 3,100 in the packages. That leaves
  room to read the code they test.
- **Before a test goes, break the rule it is about, and see another test fail.** If none does, the test stays.
  *Rejected: a mutation testing library, because it is a new dependency for something done once an area.*
- **No target for how many tests go.** An area where little is wrong gets a small PR, or none.
- **These PRs change only tests, their helpers and guidance.** A bug found on the way gets a PR of its own.

### Prompts

- **Test what varies in a prompt, not its fixed wording.** A test keeps the lines built from the word, and which rules
  show for which word. It drops a sentence that is always there, since only an edit to that sentence can break it, and
  the evals judge whether an edit was good.
- **What that gives up**: nothing but the review would notice a sentence deleted by accident, since the evals cost money
  and don't run in CI. *Rejected: quoting the wording in tests, because they fail on every reword, right or wrong.*

## PR 1: Say which test owns a rule

- **`AGENTS.md`**: the bullet “Add tests with new behaviour” becomes:

  > **Add tests with new behaviour, and test each rule once**, in the cheapest test that can state it. Don't re-test what
  > carries its own guarantee: the standard library, a dependency, or a module of ours with thorough tests. Test that
  > *this* code calls it correctly and handles the edges it exposes. Before you plan or write a test, read
  > `.claude/rules/tests.md`, which says which kind to write. Fixtures are real data, never invented.

- **`.claude/rules/tests.md`** gains the rules under “Which test owns a rule”, and this table:

  | What could break | Test | Where |
  | --- | --- | --- |
  | A rule: what is composed, read, allowed or chosen | Unit | Beside the function |
  | State over time: a late answer, a reused one, a reset | Unit, without rendering | Beside the `.svelte.ts` module |
  | The connection: an action reaches the code, and the result shows | Component, one for each path | `CardEditor.*.test.ts` |
  | How it looks | Screenshot, never a CSS class | `apps/editor/e2e/` |
  | What the page and the add-on send each other | Contract, read by both sides | `tests/contract/` |
  | What Anki does with a write | pytest, on a real collection | `apps/addon/tests/` |
  | What needs Anki's window, bridge or web server | pytest, in Anki | `apps/addon/tests/gui/` |
  | How good Claude's answers are | Eval, which is billed | `apps/editor/evals/` |

- **`.claude/rules/plans.md`**: a PR that lists tests says which rule each is for, and which existing tests it replaces.
- **`.claude/rules/editor.md`**: where it says that state gets a module, the tests of that state move with it.
- **A `/test-rigor` skill**, from the one in `foodservice-insights`. It takes a path or a git ref, and otherwise the
  branch. `tests.md` is its source of truth. Changes from the original:
  - The passes run in the order overlap, weak assertions, missing cases, since overlap is the main problem here.
  - It reads an area's tests of every kind together, and proves each removal by breaking the rule.
  - It puts each broken rule back, and ends by checking that `git diff` shows no change outside tests.
  - It reports each test removed with the test that still covers its rule.

## PR 2: Recordings and images

First, since it has the clearest overlap, and will show whether the method works. About 2,200 lines.

- **Tests**: `CardEditor.audio`, `.forvo`, `.images` and `.computer-voice`, with `recording-lookup`,
  `recording-messages`, everything in `lib/media/`, and in `card` `forvo-filename` and `checks/recording`.
- **Look first at**:
  - `CardEditor.forvo`: several downloads, a found recording removed, and a word with several readings. All three are also
    in `recording-lookup`.
  - `CardEditor.audio`: nine tests of which box a verb's recording lands in, beside the tables in `drop-target` and
    `forvo-filename`.
  - Two waits of 50 real milliseconds in `CardEditor.forvo`, to see that nothing happens.
- **Keep**: an unreadable Downloads folder and a recording gone before it is read, which only `CardEditor.forvo` covers.

## PR 3: Saving, changes and Claude's check

About 2,200 lines.

- **Tests**: `CardEditor.saving`, `.check`, `.review`, `.changes`, `.no-claude` and `.links`, with `note-check`,
  `save-messages`, `changed-from` in `card`, and `changed-fields` and `card-types` in `anki`.
- **Look first at**:
  - `CardEditor.check`: reusing an answer, asking again after a change, and asking again after a failure. All three are
    also in `note-check`.
  - `CardEditor.changes`: five of its tests fail when one line of `changed-from` breaks.
  - Checks for `button-primary` in `.review` and `.no-claude`.

## PR 4: The word and what is found for it

About 2,200 lines.

- **Tests**: `CardEditor.dictionary`, `.deck-check`, `.same-meaning` and `.other-readings`, with `lib/anki/`,
  `search-after-typing` and `links`, and in `card` `prefill`, `entry-pick` and `checks/homographs`.
- **Look first at**:
  - `CardEditor.dictionary`: five tests of filling only the blanks of a word being edited, beside `entry-pick` and
    `prefill`.
  - Checks for `text-amber-400` in `CardEditor.same-meaning`.

## PR 5: Parts of speech

About 2,500 lines.

- **Tests**: `CardEditor.parts-of-speech`, and in `card` `compose`, `inputs`, `from-note`, `to-note`, `word-forms`,
  `parts-of-speech/` and `checks/plural-hints`.
- **Look first at**: `CardEditor.parts-of-speech`, whose tests type a word and compare the note that is sent. `compose`
  and `inputs` already test most of those notes. One for each part of speech shows that its inputs are connected.

## PR 6: The form, the page and Settings

About 2,800 lines.

- **Tests**: `CardEditor.test.ts`, `CardEditor.variants`, `.comments`, `.field-order`, `.loading` and `.first-word`, with
  `page.test.ts`, `settings/`, `header/`, `optional-fields`, `field-help`, `field-labels`, `lib/api/`, the rest of
  `lib/`, the hooks and `tests/setup.test.ts`, and in `card` `draft`, `variants`, `shown-fields`, `examples` and
  `checks/examples`.
- **Look first at**:
  - `page.test.ts`, the slowest file.
  - The second test in `tests/setup.test.ts`, which tests Vitest. The first guards a hard rule, so it stays.

## PR 7: Claude's suggestions and meanings

About 2,600 lines.

- **Tests**: `CardEditor.improve-meanings`, `.suggest` and `.wiktionary-meanings`, with `claude-call` and `ask`, and in
  `card` `ai/` and `meanings/`.
- **Look first at**:
  - What `CardEditor.suggest` and `.improve-meanings` each say of a failed call and of an answer with a message, beside
    `claude-call`.
  - Three tests in `ask` that differ only in which question they ask.

## PR 8: Claude's prompts

About 1,300 lines, by the rule under “Prompts”.

- **Tests**: `suggest`, `check-prompt`, `check`, `meanings`, `note-text` and `verb-prepositions` in `lib/ai/`, and the
  graders' tests in `evals/`.
- **Look first at**: the group “for the examples” in `suggest`, and the last test in `check-prompt`.
- The prompts don't change, so no eval has to run.

## PR 9: The shared packages and the site

About 3,100 lines, most of them tables that read fast.

- **Tests**: `hebrew`, `dictionary`, `claude`, the site's, and what PR 3 leaves of `anki`.
- **Start by breaking ten rules.** If each fails one test, in the right place, delete this section instead of looking for
  something to change.
- **Look first at**: 21 partial matches in `lookup`, in `dictionary`.

## PR 10: The add-on's requests

About 1,900 lines. Start as in PR 9.

- **Tests**: `test_api`, `test_bridge`, `test_server`, `test_writes`, `test_anki_reads`, `test_card_types`,
  `test_claude_key`, `test_claude_pass_through`, `test_dictionary`, `test_draft` and `test_forvo`, with `test_page`,
  `test_settings` and `test_web_exports` in `gui/`.
- **Look first at**: `test_server`, where the sandbox answers a request of each kind over HTTP. It needs one that gives
  JSON, one that gives a file and one that fails.

## PR 11: The add-on's set-up and sandbox

About 2,300 lines. Start as in PR 9.

- **Tests**: everything else in `apps/addon/tests/`.

## PR 12: Screenshots

- **Go through the 120 or so scenes in `apps/editor/e2e/`, one spec at a time**, by the rule in `editor.md`: a state that
  differs from another only in its words needs a component test, not an image.
- **Look first at** `save.screenshot.ts`, which has the most scenes.
- Last, because PRs 2 to 6 drop checks of CSS classes, and an image has to show each of those states.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- PRs 10 and 11: also `pnpm build`, then `just lint && just check && just test`.
- PRs 2 to 6 and 12: also CI's Screenshots job, with no image changed by PRs 2 to 6.
- Every PR from 2 on: its description lists each test removed, the rule broken to prove it, and the test that failed. It
  gives the number of tests and their time, before and after.
- PR 1: in a new session, ask for a plan that moves some state into a module. It should say which tests move.

## Order

PR 1 comes first, then PR 2. The rest share few files, so they can go in any order or in parallel, except that PR 12 is
last. Before a feature changes an area, do that area's PR.
