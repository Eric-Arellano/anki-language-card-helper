---
paths:
  - "packages/**"
---

# The shared packages

Imports point one way: `hebrew`, `anki` and `claude` import none of ours, `dictionary` imports
`hebrew` and `anki`, and `card` imports `hebrew`, `anki` and `dictionary`.

- `hebrew` knows Hebrew text, and nothing of Anki or the editor. It is pure: its `check` fails on a
  `fetch`, the DOM or a `node:` import.
- `anki` is Anki's own formats, our note type and the allowlisted AnkiConnect client.
- `dictionary` builds the Wiktionary index and looks words up in it.
- `claude` asks Claude for a structured answer. The caller passes in where to ask and the request
  settings.
- `card` turns the editor's inputs into fields and back, and fills them from the dictionary and
  from Claude's answers. It is pure like `hebrew`.
  - `parts-of-speech/` holds a part of speech's own inputs, and each rule that differs by part of
    speech. The `switch` that picks between them stays outside, in the file for its subject.
  - `meanings/` holds the list of meanings.
  - `ai/` holds what Claude is asked and how its answers fill the inputs.
  - `checks/` holds what only advises the human, never filling a field.
