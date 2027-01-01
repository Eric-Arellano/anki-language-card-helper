---
paths:
  - "apps/editor/**"
---

# The editor

- **Svelte 5 runes only.** Most Svelte in training data is Svelte 4, so look an API up with the
  Svelte MCP server rather than recalling it, and run `svelte-autofixer` on each Svelte file you
  write until it reports nothing.
- **Anything `evals/` or `scripts/` imports stays clear of `$app/*`**, because Node runs those files directly,
  without Vite. `#lib/….ts` is fine there: it is a subpath import in the editor's `package.json`,
  which Node resolves itself.
- **`svelte-kit sync` is inlined into `check` and `test` on purpose**: it has to run first, and pnpm
  runs `prepare` only on install.

## Where a module goes

A directory under `src/lib/` says what its files may touch, so put a module where its imports allow:

- `media/` is what the browser does with an attachment, up to storing it.
- `api/` is the page's requests to the add-on, and the types the add-on answers with. `api.py` in the
  add-on lists every one. `api/anki/` has a file for each subject under `/api/anki/`.
- `anki/` is what the browser makes of Anki's reads, which it asks for by name through
  `api/anki/reads.ts`'s `readOnlyAnki`.
- `ai/` is what the browser asks Claude and makes of the answers, through the add-on's pass-through.
- `hebrew-splits/` is the list of English that Hebrew splits between words, which a script writes.
- `components/` is grouped by the section of the editor a component renders, with `ui/` for
  widgets no section owns. A section of one component stays beside `CardEditor`. A field that does
  more than hold text gets a component of its own in `fields/`, built on `Field` or `TextField`,
  rather than a branch in either, so that removing the field deletes a file. Each part of “Make your
  cards better” is a `ui/Row.svelte`, in `media/` or `fields/`.
- State with rules of its own gets a `.svelte.ts` module beside the component that uses it, tested
  without rendering the editor, as `fields/optional-fields.svelte.ts` is. When existing state moves
  to one, the tests of its rules move with it. `CardEditor` only wires sections together.
- The top-level `*.ts` files are pure editor copy and config with no narrower home, which the
  prompts in `ai/` may read too (`field-help.ts`).

A component wires these together. Logic worth a unit test moves out into one of them, or into
`packages/card` when it is pure.

## Screenshots

A change to what the editor shows needs the screenshot spec of each section it touches. The specs in
`e2e/` are named for the sections.

- Run `pnpm test:screenshots word`. After a change you meant, run `pnpm screenshots:update word`
  instead, which compares too, and look at each image it rewrote.
- Capture only what a state changes, such as one field or one box, so a PR's images show what the PR
  changed. Keep an image or two of each whole section, for how its fields sit together. Only
  `page`, the `whole-page` of Settings and the cards capture a whole page.
- A state that differs from another only in its words needs a component test, not an image.
- CI runs every spec on each PR, so run them all yourself only after changing what every section
  shares, such as `components/ui/` or the global styles. Once you push, check that CI's Screenshots
  job passes.
