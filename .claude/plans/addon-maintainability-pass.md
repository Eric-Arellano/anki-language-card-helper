# Maintainability pass on the add-on

## Context

The add-on went from a window to answering the editor's whole contract in about a week. This pass
makes its Python easy to read and change before other plans build on it. The add-on's own modules
held up: most do one thing, the names are good, and the contract cases keep Python and TypeScript in
step. What needs work is the code around them.

Read on 2026-12-26. Other PRs land before the rest of this pass, so check each claim against the code
first. The rules that keep the collection and the key safe have tests, which each PR can lean on.

### Files that hold several subjects

| File under `apps/addon/` | Lines | What it mixes |
| --- | --- | --- |
| `tests/test_server.py` | 628 | tests of scenarios, the sandbox's state and its HTTP server |
| `src/hebrew_editor_dev/sandbox/server.py` | 377 | reading scenarios, the sandbox's state and HTTP |

### What is repeated

- Answering a request: `bridge.py` and the sandbox's server each pick the thread, log a failure,
  answer 500 and encode the body.
- Replacing a file whole: `write_draft` and `save_key`.
- In the tests: 9 scenario files written and patched in, and 6 sandboxes closed by hand.

### Bugs found on the way

- If `save_key` fails partway, it leaves a stray file in `user_files/` that can hold the key.
- `apps/editor/src/lib/api/forvo.ts` says Forvo's threads are shared with the dictionary and Anki.
  Since #344, each answer has a thread of its own.

## Decisions

- **Two packages: `hebrew_editor` is exactly what ships, and `hebrew_editor_dev` is what only this
  checkout runs.** `test_addon_imports.py` fails when the first imports the second. Paths in the
  checkout, such as fixtures, scenarios and contract cases, go in `hebrew_editor_dev/paths.py`.
- **`hebrew_editor/gui/` is the only code that ships and imports `aqt`**, and a test checks it.
- **What test files share goes in `hebrew_editor_dev/testing/`**, because pytest's `importlib` mode
  keeps a test from importing another test file or `conftest.py`. Fixtures stay in `conftest.py`.
- **A file is split by subject, not by length.** `gui/key_dialog.py` is 260 lines about one
  dialog, so it stays whole.
- **Only PR 1 changes behaviour**, and only as it says.
- Considered, not done:
  - **Tidying `sandbox/starter_deck.py`.** "Delete the starter deck" in
    `anki-setup-and-template-sync.md` deletes it.
  - **A folder for the three Claude modules.** Their names already group them.
  - **Rewriting `route` in `api.py`.** It is long, but it reads as a table of requests.
  - **Generating Python's copies of TypeScript constants.** A test already compares each one with the
    source, and fails loudly.
  - **The add-on's TypeScript.** `bridge.ts`, `draft.ts` and `claude.ts` each do one thing.

## PR 1: Answer the page one way

- `answer_or_refusal` in `api_response.py` also logs an unexpected failure and answers with
  `unexpected_failure`. `bridge.py` and the sandbox's server stop calling it themselves. The bridge
  answers the page before it tells Anki what changed, so a failure there can't turn a saved word into
  an error.
- One function replaces a file whole, readable by the learner's account alone, and removes its partial
  file if it fails. `write_draft` and `save_key` use it. A test makes the swap fail and finds no key
  left behind.
- `AddonFiles` can be made from the add-on's folder, so the names `user_files`, `web` and
  `hebrew.sqlite` are each written once. `gui/window.py`, `gui/menus.py`, the install and the
  sandbox use it.
- Correct the comment in `forvo.ts`. Asking once at a time still matters, because each unanswered
  question from macOS holds a thread.

## PR 2: Split the sandbox's server

- `sandbox/scenario.py`: `Scenario` holds everything a scenario sets, where today it leaves out the
  notes, edits and renames. `parse_scenario` checks the JSON without touching a collection, and
  `seed` puts it into one. The comment on the format moves here.
- `sandbox/sandbox.py`: `Sandbox`, which becomes a context manager.
- `sandbox/server.py` keeps HTTP.
- `sandbox/claude.py` becomes `claude_replies.py`, since the add-on has Claude modules of its own.
- `sandbox/collection.py` gets one function each to find a note type and a deck by name or raise, in
  place of five lookups.
- `test_server.py` splits the same way. The tests of refused scenarios call `parse_scenario`, so they
  no longer need a collection, a file or a patched `SCENARIOS`.

## Verification

- For each PR, run `pnpm build`, then `just lint && just check && just test`, and
  `pnpm lint && pnpm check && pnpm test`. CI runs the Python on Linux and Windows.
- PR 1: in `just sandbox-anki`, open the window from the menu and the top bar, add a word,
  save a change to it, and open the key dialog. In `just sandbox-anki-dev`, the editor hot-reloads.
- Each PR: CI's Screenshots job passes with no image rewritten.
