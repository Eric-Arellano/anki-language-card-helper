---
paths:
  - "**/*.test.ts"
  - "**/tests/**"
  - "apps/editor/e2e/**"
---

# Tests

Tests are what make this tool easy to maintain and extend, so new behaviour comes with them.

- **Keep tests fast and independent.** Put the logic worth testing in pure functions, and test
  the rest through a fake Anki client, a fake `ClaudeMessages` and a mocked `fetch`.
- **Don't re-test something that already carries its own guarantee**: the standard library, a
  dependency, or a leaf module with its own exhaustive tests. Test the integration point instead:
  does *this* code call it correctly and handle the edges it exposes.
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
