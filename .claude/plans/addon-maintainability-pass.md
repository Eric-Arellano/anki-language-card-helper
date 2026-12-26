# Maintainability pass on the add-on

## Context

The add-on went from a window to answering the editor's whole contract in about a week. This pass
makes its Python easy to read and change before other plans build on it. The add-on's own modules
held up: most do one thing, the names are good, and the contract cases keep Python and TypeScript in
step. What needs work is the code around them.

Read on 2026-12-26. Other PRs land before the rest of this pass, so check each claim against the code
first. The rules that keep the collection and the key safe have tests, which the moves can lean on.

### Files that hold several subjects

| File under `apps/addon/` | Lines | What it mixes |
| --- | --- | --- |
| `tests/test_server.py` | 628 | tests of scenarios, the sandbox's state and its HTTP server |
| `src/hebrew_editor_dev/sandbox/server.py` | 378 | reading scenarios, the sandbox's state and HTTP |
| `src/hebrew_editor/window.py` | 241 | the window, and what the add-on puts in Anki's menus and top bar |

### Structure that has to be remembered

Which of the add-on's modules import `aqt` is a rule in `.claude/rules/python.md` that nothing
checks.

### What is repeated

- Answering a request: `bridge.py` and the sandbox's server each pick the thread, log a failure,
  answer 500 and encode the body.
- Replacing a file whole: `write_draft` and `save_key`.
- In the tests: 9 scenario files written and patched in, and 6 sandboxes closed by hand.

### Bugs found on the way

- If `save_key` fails partway, it leaves a stray file in `user_files/` that can hold the key.
- `writes.py` tells the learner "AnkiConnect refused addNote: …", a word they don't know.
- A write silently skips a field the note type lacks, which loses what the learner typed there. The
  page normally stops them sooner.
- The refusal of a media file says "under 8 MiB", a limit the add-on doesn't have.
- `apps/editor/src/lib/api/forvo.ts` says Forvo's threads are shared with the dictionary and Anki.
  Since #344, each answer has a thread of its own.

## Decisions

- **Two packages: `hebrew_editor` is exactly what ships, and `hebrew_editor_dev` is what only this
  checkout runs.** `test_addon_imports.py` fails when the first imports the second. Paths in the
  checkout, such as fixtures, scenarios and contract cases, go in `hebrew_editor_dev/paths.py`.
- **`hebrew_editor/gui/` is the only code that ships and imports `aqt`**, and a test checks it.
- **What test files share goes in `hebrew_editor_dev/testing/`**, because pytest's `importlib` mode
  keeps a test from importing another test file or `conftest.py`. Fixtures stay in `conftest.py`.
- **Moves come first, then changes to the code.** A PR that moves code changes no test beyond its
  imports and the file it sits in.
- **A file is split by subject, not by length.** `key_dialog.py` is 250 lines about one dialog, so it
  stays whole.
- **Only PRs 2 and 3 change behaviour**, each only as it says.
- Considered, not done:
  - **Tidying `sandbox/starter_deck.py`.** "Delete the starter deck" in
    `anki-setup-and-template-sync.md` deletes it.
  - **A folder for the three Claude modules.** Their names already group them.
  - **Rewriting `route` in `api.py`.** It is long, but it reads as a table of requests.
  - **Generating Python's copies of TypeScript constants.** A test already compares each one with the
    source, and fails loudly.
  - **The add-on's TypeScript.** `bridge.ts`, `draft.ts` and `claude.ts` each do one thing.

## PR 1: Put what imports `aqt` in `gui/`

- `gui/` takes `window.py`, `key_dialog.py` and `background.py`. `gui/menus.py` takes what
  `window.py` adds to Anki: the Tools menu items, the top bar link and “Paste”.
- `test_addon_imports.py` fails when anything else that ships imports `aqt`. The rule in `python.md`
  becomes one line.
- In `key_dialog.py`, the pair of a text and its colors by theme gets a named type, in place of
  `tuple[str, dict[str, str]]`.
- The tests in `tests/gui/` and `testing/editor_window.py` name the add-on's modules as
  `installed("window")`, so those names change with the move.
- `load_editor_from` in `dev_anki/dev_server.py` replaces `editor_url` by module name, so it changes
  with the move.

## PR 2: Write to the collection directly

Only `writes.py` uses the write half of `ankiconnect.py`, which still takes AnkiConnect's params and
refuses in its words.

- `writes.py` calls the `Collection` itself. `NewNote`, `NoteUpdate`, `DuplicateRefusal`,
  `_refuse_media` and `_ask_anki` go.
- `ankiconnect.py` holds only the page's reads, so it becomes `anki_reads.py`. Update the copies of the
  allowlist that name it: `AGENTS.md`, `anki-guard.sh` and `client.ts`.
- `notes_info` answers only what the page reads: the ID, note type, `mod` and fields. That drops
  `PROFILE`, which says "User 1" whatever the profile is.
- Fixes, in the contract cases too:
  - A write Anki refuses says so in a learner's words, with Anki's own error under Copy details. If
    "Errors and status, after the add-on" in `learner-onboarding.md` has landed, use its wording.
  - A field the note type lacks is refused, and nothing is written.
  - "under 8 MiB" goes.

## PR 3: Answer the page one way

- `answer_or_refusal` in `api_response.py` also logs an unexpected failure and answers 500. `bridge.py`
  and the sandbox's server drop their own copies. The bridge answers the page before it tells Anki
  what changed, so a failure there can't turn a saved word into an error.
- One function replaces a file whole, readable by the learner's account alone, and removes its partial
  file if it fails. `write_draft` and `save_key` use it. A test makes the swap fail and finds no key
  left behind.
- `AddonFiles` can be made from the add-on's folder, so the names `user_files`, `web` and
  `hebrew.sqlite` are each written once. The window, the install and the sandbox use it.
- Correct the comment in `forvo.ts`. Asking once at a time still matters, because each unanswered
  question from macOS holds a thread.

## PR 4: Split the sandbox's server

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
- PR 1: the number of tests is the same before and after, apart from the new `aqt` one.
- PRs 1 and 3: in `just sandbox-anki`, open the window from the menu and the top bar, add a word,
  save a change to it, and open the key dialog. In `just sandbox-anki-dev`, the editor hot-reloads.
- PRs 2, 3 and 4: CI's Screenshots job passes with no image rewritten.
- PR 2: rename a field in `just sandbox-anki` while a word is open, then save. The editor says why it
  can't, and the note is unchanged.
