---
paths:
  - "apps/addon/**"
---

# Python

`apps/addon/` is the Python half of the tool, in two packages. `hebrew_editor` is the Anki add-on,
and all of it ships. `hebrew_editor_dev` is what only this checkout runs, such as the sandbox Anki
and the tools that install and package the add-on. `AGENTS.md` applies here too, apart from what is
specific to TypeScript and Svelte.

- **In `hebrew_editor`, a folder holds what one subject needs several modules for**, and its `__init__.py`
  says what the subject is. `notes/` may import `cards/` and `set_up/`, and `cards/` may import `set_up/`,
  never the other way. What no folder covers stays at the top.
- **`hebrew_editor` never imports `hebrew_editor_dev`**, which no learner has.
- **Run the tools through the root `Justfile`**, which `just` lists, from anywhere in the repo:
  `just test -k notes_info -x`. Anything else is `uv run` from `apps/addon/`. `AGENTS.md` §
  Verifying a change has the full gate.
- **ty is the typechecker. Annotate new code.**
- **Name `encoding="utf-8"` on every text read and write.** Windows defaults to another encoding,
  which garbles Hebrew.
- **What works on a collection takes a `Collection`**, never Anki's running app, so the add-on can
  hand it `mw.col`. What only the sandbox needs, such as making a collection or serving HTTP,
  goes in `hebrew_editor_dev/sandbox/`.
- **The module that does the work checks its request**, and refuses one of another shape with
  `AppBug`. `api.py` only routes, so a new request is one more `case` there.
- **`anki` and `aqt` are pinned to the version my Anki runs.** Bump both with Anki, not on their own.
- **In `hebrew_editor`, only `gui/` imports `aqt`**, so everything else runs without Qt.
- **Tests read the repo's fixtures** (`tests/fixtures/` at the root), which are real data, and
  open a fresh collection each through the `collection` fixture in `tests/conftest.py`. Name a test
  for its subject and situation, as a sentence: `test_add_note_refuses_a_duplicate`.
- **A test that needs Anki desktop running goes in `tests/gui/`**, whose files share one Anki. What
  test files import from each other goes in `hebrew_editor_dev/testing/`.
