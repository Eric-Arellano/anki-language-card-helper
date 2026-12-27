<!--
Claude Code loads this file into every session, through CLAUDE.md. Keep it to what every task
needs, under about 200 lines: guidance for one part of the repo goes in `.claude/rules/` with a
`paths:` glob, which loads only when a matching file is opened, and a procedure goes in a skill.
Run `/doctor prompt-audit` now and then for instructions that have gone stale.
-->

# Agent guide

How we want code written here, and the rules this project can't afford to have broken.

**The code is the source of truth.** Commands are defined in [`package.json`](package.json) and
the `Justfile`; the note type lives in `packages/anki/src/note-type.ts`, and each format in the
module that uses it. When a doc disagrees with the code, the code wins and the doc is a bug to
fix. Python, tests, plans and the site each have more guidance in `.claude/rules/`, which loads
when you open a file it covers.

## Hard rules

This tool talks to my real Anki collection and is published openly. Each rule below guards one of
those two facts.

- **Call only the allowlisted AnkiConnect actions.** AnkiConnect reaches my own Anki from a
  terminal. Code and `curl` may call `version`, `deckNames`, `modelNames`, `modelFieldNames`,
  `modelFieldDescriptions`, `modelTemplates`, `modelStyling`, `findNotes`, `notesInfo` and
  `retrieveMediaFile`. `curl` alone may also call `storeMediaFile` and, to review my scheduling,
  `getDeckConfig`, `findCards`, `cardsInfo` and `getReviewsOfCards`, which only read. The list has
  three more copies, changed with this one: `.claude/hooks/anki-guard.sh` enforces it on `curl`, and
  `packages/anki/src/client.ts` and the add-on's `anki_reads.py` hold the reads.
- **Only the app's buttons add or edit a note, through the add-on.** `writes.py` in the add-on makes
  every write to a note, and checks it first. Before a learner's first word, Add to deck also sets
  Anki up through `set_up.py`, which makes the note type, the decks, and their presets, and turns on
  FSRS. Before a later add or save, it makes a deck of ours again if the learner deleted it, and
  updates a card template or the Styling if it still matches an older version of ours. It never
  changes a template that someone edited, nor a deck, a preset, or a schedule that the learner already
  has. Nothing here deletes a note.
- **Don't call `storeMediaFile`, click Add to deck or Save changes in a running app, or run
  `just install-addon`, against my real Anki without asking.** `storeMediaFile` writes into my media
  folder, Add to deck adds a note, Save changes edits one, and `just install-addon` replaces the
  add-on my Anki runs. The sandbox holds nothing of mine, whether `pnpm sandbox` opens it in a
  browser or `just sandbox-anki` in Anki desktop, so there any of them needs no asking. To try
  `just install-addon` itself, point `ANKI_BASE` at a scratch folder.
- **The app never reaches a third-party site, except `api.anthropic.com`.** No module calls `fetch`
  on an outside host; the tool only builds links I click. The one exception is Claude, reached only
  through the add-on's pass-through, `claude_pass_through.py`, and only when I click a button, Add
  to deck or Save changes. The pass-through adds the key, which never reaches the page. The add-on's
  key dialog also asks Anthropic whether a key works, when I click Save key or open the dialog with
  a key saved. No test reaches the network, a real Anki or the real Anthropic API. The site loads
  nothing from another host either: no analytics, font service or embed.
- **Don't call Claude against the real API without asking**, whether by clicking in a running app
  or from a script such as `pnpm eval`. Every call costs money. Under `pnpm sandbox`, Claude replays
  recorded replies, so there a click needs no asking. Under `just sandbox-anki`, Claude is the real
  one.
- **Never download the dictionary, and never load it whole.** I put the kaikki.org JSONL in
  `data/`. It is large, so stream it with `grep`, `head` or `readline`.
- **Follow the Hebrew text rules.** Build keys through `packages/hebrew/`, never by ad hoc string
  edits. Display pointed text exactly as its source has it, and NFC-normalize both sides before
  comparing. Never derive the unpointed `Word` field from the pointed one.
- **Never guess.** Missing or ambiguous data leaves a field blank or shows choices.
- **Ask before adding a dependency**, including a dev dependency. Prefer the standard library,
  then first-party code when it is simple to write, because supply-chain security is a pain.
- **Svelte 5 runes only.** Most Svelte in training data is Svelte 4, so look an API up with the
  Svelte MCP server rather than recalling it, and run `svelte-autofixer` on each Svelte file you
  write until it reports nothing.
- **No secrets, and no absolute home paths**, in code, config or fixtures. AnkiConnect is called
  without an API key, and the Anthropic key is only read from `ANTHROPIC_API_KEY`, or in the
  add-on from its private folder in Anki's data folder, which `just sandbox-anki` and
  `just install-addon` fill from that variable. Nothing private goes in the add-ons folder.

## Verifying a change

Run `pnpm lint && pnpm check && pnpm test` before saying a change works, however narrow the
change. While iterating, run one package's tests matching a file name with
`pnpm --filter @anki-hebrew/card test to-note`. `svelte-kit sync` is inlined into `check` and
`test` on purpose: it has to run first, and pnpm runs `prepare` only on install. A change under
`apps/addon/` also needs `just lint && just check && just test`, after a `pnpm build`, since the
tests open the last build in Anki. A change to the site also needs a look at `pnpm site`, at a
phone's width too.

A change to what the editor shows also needs the screenshot spec of each section it touches, such as
`pnpm test:screenshots word`. The specs in `apps/editor/e2e/` are named for the sections. After a
change you meant, run `pnpm screenshots:update word` instead, which compares too, and look at each
image it rewrote. CI runs every spec on each PR, so run them all yourself only after changing what
every section shares, such as `components/ui/` or the global styles. Once you push, check that CI's
Screenshots job passes.

A change that typechecks but has not been run is not verified. Report what you actually ran; if
something is failing or you skipped a step, say so. A test that fails and then passes unchanged
is a flake: name it in your report, but don't stop to fix it unless asked.

Before committing, read `git status` and the diff for secrets, absolute home paths and anything
from `data/`.

## Claude Code plans

`.claude/plans/` holds a plan per multi-step feature in flight, named for its feature. `ls` it
before starting a change, and read a plan only when its name covers what you were asked to do. A
plan is where the work was headed, not a spec: where the code has since moved on, the code wins,
so say so rather than follow the plan into a design it already abandoned. `/plan-adopt` brings a
plan in and `/plan-advance` folds each landed PR out of it. `.claude/rules/plans.md` has the
format, so read it before writing a plan by hand.

## How we write code

Context beats dogma: sometimes DRY is right, sometimes WET. Beyond that, the defaults we want
differ from an agent's defaults:

- **Solve it the simplest way.** Future needs are hard to predict; simple code is the easiest
  to refactor, so no premature generalization.
- **Keep the abstraction level a reader can hold**, about seven things at once: helper
  functions, whitespace, data structures.
- **Immutable by default**, and `map`/`filter`/`reduce` over an unconstrained `for` loop when
  they read better.
- **Make illegal states unrepresentable**: algebraic data types and `gender: 'm' | 'f' | 'mf'`,
  not `gender: string`.
- **Composition over inheritance; classes are often overkill**, and keep class-level state
  minimal.
- **Early returns**, so the main logic is not nested. **Extract pure functions** from impure
  ones; they are what tests reach easily.
- **Use `async`/`await`**, not promise chains.
- **Anything the editor's `evals/` imports stays clear of `$app/*`**, because Node runs those
  files directly, without Vite. `#lib/….ts` is fine there: it is a subpath import in the editor's
  `package.json`, which Node resolves itself.
- Don't bind a local that only renames something already named; inline the access instead. A
  local that names a computed value, or adds meaning, is fine.
- **Add tests with new behaviour**, through the pure functions where you can. Fixtures are real
  data, never invented. `.claude/rules/tests.md` has the rest.

### Where code goes

A package under `packages/` is shared by the apps. Imports point one way: `hebrew`, `anki` and
`claude` import none of ours, `dictionary` imports `hebrew` and `anki`, and `card` imports those
three.

- `hebrew` knows Hebrew text, and nothing of Anki or the editor. It is pure: its `check` fails on a
  `fetch`, the DOM or a `node:` import.
- `anki` is Anki's own formats, our note type and the allowlisted AnkiConnect client.
- `dictionary` builds the Wiktionary index and looks words up in it.
- `claude` asks Claude for a structured answer. The caller passes in where to ask and the request
  settings.
- `card` turns the editor's inputs into fields and back, and fills them from the dictionary and
  from Claude's answers. A part of speech's own inputs go in `parts-of-speech/`, the list of
  meanings in `meanings/`, what Claude is asked and how its answers fill the inputs in `ai/`, and
  what only advises the human, never filling a field, in `checks/`. It is pure like `hebrew`.

A directory under `apps/editor/src/lib/` says what its files may touch, so put a module where its
imports allow:

- `media/` is what the browser does with an attachment, up to storing it.
- `api/` is the page's requests to the add-on, and the types the add-on answers with. `api.py` in the
  add-on lists every one.
- `anki/` is what the browser makes of Anki's reads, which it asks for by name through
  `api/anki.ts`'s `readOnlyAnki`.
- `ai/` is what the browser asks Claude and makes of the answers, through the add-on's pass-through.
- The top-level `src/lib/*.ts` files are pure editor copy and config with no narrower home, which
  the prompts in `ai/` may read too (`field-help.ts`).
- A component wires these together. Logic worth a unit test moves out into one of them.
- `components/` is grouped by the section of the editor a component renders, with `ui/` for
  widgets no section owns. A section of one component stays beside `CardEditor`.

`apps/addon/` is the Python half: the Anki add-on, which is whatever reaches Anki, Anthropic or the
disk, and the tools around it, such as the sandbox Anki. `src/hebrew_editor/` holds exactly what
ships, and `src/hebrew_editor_dev/` what only this checkout runs. `apps/docs/` is the learner site,
published to GitHub Pages for the classmate in § What the editor says. Developers read the README
instead.

### Comments and docs

Prefer self-documenting code: a good name beats a comment explaining a bad one. Write the comment
the code cannot say — a security invariant, a subtle edge case, a quirk of Anki or of the
Wiktionary data — and give it the room it needs. If a reader could recover the fact from the
code, the types or the test name, the comment is a second copy that will drift.

- **Put it on the thing it explains**: the line, or the file header when it holds across the
  file. Not in a doc comment one level up.
- **Don't narrate the design of a function whose signature already shows it.** The shape to
  avoid is a summary line, a blank `*`, then a paragraph of rationale. Keep the summary; drop the
  paragraph. Don't restate the test name above the test, and skip prose that only reassures.

Our worry is not too few docs; it is docs that quietly stop being true.

- **A decision that one file enacts is documented on that file.** Ask which file someone would
  have to edit to reverse the decision, and put the reasoning there.
- **The README covers what someone runs**, not how the build is wired.
- **Say it once, and briefly.** Never restate what the code already states — no schemas, file
  trees or config values. Name the file that holds the fact instead. If a refactor that changes
  no behaviour would force a doc edit, the doc describes mechanism: fix the doc.
- **Record rejected alternatives as one-liners** (`*Rejected: X because Y.*`), but only when
  someone is likely to relitigate the decision. **Mark anything unresolved `**Open:**`** so it
  is greppable.

## What the editor says

The editor is for a classmate in a Hebrew class who may never have used Anki, and who will make
their hundredth card with the same screen as their first. Every message, label and piece of help
follows these rules, and so does every page of the site.

- **Write for the classmate.** Use no word someone new to Anki wouldn't know, unless the message
  teaches it: not AnkiConnect, `mod`, a route, a status code, a file path or an environment
  variable. Hebrew-learning terms such as niqqud, binyan and root are fine, since a class uses
  them.
- **Write plain sentences.** One idea per sentence, in the active voice, with a named subject:
  you, Claude, Anki or Wiktionary. Lead with the point. Avoid chains of commas, stacked colons and
  clauses tacked on at the end. Start a new sentence rather than join two ideas with a comma, and use
  the Oxford comma in a list. Read it aloud, and if you would say it differently, write that. A
  label or a status may be a fragment, like "Not in the deck yet.", but an instruction may not.
- **Use "will" for what happens after the learner does something, or doesn't**: "If you add only one
  recording, your cards will play only that form." Keep the present tense for what is always true:
  "Forvo lets you download a recording only when you're signed in."
- **Name what a pronoun points at.** A message is read alone, so "it", "this" and "that" open
  no message and never stand for something only the screen shows. Name the word, the field or
  the button instead: "Wiktionary has no entry for כלב", not "Wiktionary doesn't have it".
- **Give each thing one name**, the same everywhere, and name a control by its exact label in
  curly quotes, so a label never reads as part of the sentence: The “Improve with Claude” button
  fills in each preposition. Quote a deck, field or menu named in Anki the same way. A
  word is what the learner makes, even a phrase, and a card is what Anki quizzes them on. "Note"
  never appears, since a newcomer doesn't know a note makes several cards, and calling the note a
  card would mislead a power user. The dictionary is Wiktionary, the name on its link. The app is
  the card helper, the name on its tab, since Anki has editors of its own. "Editor" is the code's
  name only.
- **Say what happened, then what to do.** A message that leaves the learner stuck names the next
  step. An error the learner can do nothing about is the app's bug. It says to try again and then
  restart Anki, and offers Copy details and a link to the site's help page, which says how to report
  the bug.
- **Say each state once, where it applies**: app-wide state in the header, a field's state at the
  field.
- **Stay quiet when things are fine.** A normal state takes little room or none. A message earns
  its room by changing what the learner does next, and text on every card must still be worth
  reading on the hundredth.
- **Guidance is a one-line summary, with the rest folded under it**, for everyone, every time.
  `PrepositionHelp.svelte`'s `<details>` is the pattern. The summary is enough on its own to fill
  the field, and the fold doesn't repeat it. A field whose label already says enough gets no
  summary. Only guidance folds: every section shows on every card.
- **Claude being off is an offer, not a fault**: one quiet line in the header, saying what Claude
  would do for a card and roughly what it costs.

## PRs and what's off limits

- We squash-merge, so a PR can have as many commits as you want; it is the atomic unit of change.
  Keep PRs as small and focused as feasible, for review and for `git bisect`, and use "prefactor"
  PRs that refactor in anticipation of a feature without adding it yet.
- Don't touch CI, or the guardrails in `.claude/settings.json`, unless that is the task.
- Don't commit secrets or anything from `data/`.
