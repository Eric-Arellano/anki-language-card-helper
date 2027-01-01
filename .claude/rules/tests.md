---
paths:
  - "**/*.test.ts"
  - "**/tests/**"
  - "apps/editor/e2e/**"
---

# Tests

Tests are what make this tool easy to maintain and extend, so new behaviour comes with them.

## Which test owns a rule

**Each rule is tested once, by the cheapest test that can state it.** A test further out checks only
that the parts are connected: that a click reaches the module, and that its answer shows.

| What could break | Test | Where |
| --- | --- | --- |
| A rule: what is composed, read, allowed or chosen | Unit | Beside the function |
| State over time: a late answer, a reused one, a reset | Unit, without rendering | Beside the `.svelte.ts` module |
| The connection: an action reaches the code, and the result shows | Component, one for each path | Beside the component, mostly `CardEditor.*.test.ts` |
| How it looks | Screenshot, never a CSS class | `apps/editor/e2e/` |
| What the page and the add-on send each other | Contract, read by both sides | `tests/contract/` |
| What the add-on does, such as a write to Anki | pytest, on a real collection where it needs one | `apps/addon/tests/` |
| What needs Anki's window, bridge or web server | pytest, in Anki | `apps/addon/tests/gui/` |
| How good Claude's answers are | Eval, which bills only with `--pay` | `apps/editor/evals/` |

- **Ask of each component test**: if the module under it were certainly correct, could this test
  still fail? If not, it tests the module again.
- **When code moves to a module, the tests of its rules move too, or the module gets none.** Don't
  write new tests for the module and also leave the old ones as they were.
- **A rule that only a component test covers can stay there.** Moving a test that works saves
  little.
- **Two kinds of overlap are on purpose**: both sides of `tests/contract/`, and the hard rules in
  `AGENTS.md` on my Anki, the key and the network.
- **Test what varies in a prompt, not its fixed wording**: the lines built from the word, and which
  rules show for which word. Only an edit to a fixed sentence can break it, and the evals judge
  whether that edit was good.

## Writing a test

- **Keep tests fast and independent.** Put the logic worth testing in pure functions, and test
  the rest through a fake Anki client, a fake `ClaudeMessages` and a mocked `fetch`.
- **Fixtures are real data**: Anki notes as AnkiConnect returned them, and JSONL lines copied
  from the dictionary. Never invent one. A state that needs what a learner typed or renamed in
  Anki is a sandbox scenario's `edit` or `rename` of a real note in `tests/scenarios/`, not a
  made-up fixture.
- **Prefer `toEqual` over `toMatchObject`**: a full equality check catches an unexpected field a
  partial match would silently let through. Fall back to a partial match only when the full
  value is noisy or irrelevant to what the test is checking.
- **Cover the edge cases the source code actually branches on**: empty, null and boundary
  inputs, and error paths, not just the happy path.
- **The top-level `describe` names the subject**: the exported symbol or the component. **A
  nested `describe` names the situation**, so the path reads as a sentence. Never spell the
  group into the test title; two levels is the working depth. Python names a test as one
  sentence instead, as `.claude/rules/python.md` says.
- Arrange-step locals get more slack than `AGENTS.md` gives a local that only renames.
