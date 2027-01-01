<!--
Claude Code loads this file into every session, through CLAUDE.md. Keep it to what every task
needs, under about 200 lines: guidance for one part of the repo goes in `.claude/rules/` with a
`paths:` glob, which loads only when a matching file is opened, and a procedure goes in a skill.
Run `/doctor prompt-audit` now and then for instructions that have gone stale.
-->

# Agent guide

An Anki add-on that makes Hebrew flashcards, and its learner site.

**The code is the source of truth.** When a doc disagrees with the code, the code wins and the doc
is a bug to fix. Commands are defined in [`package.json`](package.json) and the `Justfile`, and the
[README](README.md) says when to use them.

**`.claude/rules/` has more on each part of the repo.** A rule file loads when you open a file it
covers. Before you add the first file somewhere, or plan a change there, read its rule file yourself.

## Hard rules

This tool talks to my real Anki collection, spends my money on Claude, and is published openly.

### My Anki

- **Call only the allowlisted AnkiConnect actions.** AnkiConnect reaches my own Anki from a
  terminal. Code and `curl` may call `version`, `deckNames`, `modelNames`, `modelFieldNames`,
  `modelFieldDescriptions`, `modelTemplates`, `modelStyling`, `findNotes`, `notesInfo` and
  `retrieveMediaFile`. `curl` alone may also call `storeMediaFile` and, to review my scheduling,
  `getDeckConfig`, `findCards`, `cardsInfo` and `getReviewsOfCards`, which only read. The list has
  three more copies, changed with this one: `.claude/hooks/anki-guard.sh` enforces it on `curl`, and
  `packages/anki/src/client.ts` and the add-on's `anki_reads.py` hold the reads.
- **Only the app's buttons add or edit a note, through the add-on.** `writes.py` makes every write to
  a note, and checks it first. An add or a save can also change other words with the same English,
  but only which words their `Meanings` name, and only as the review showed. The first add also notes
  in Anki's config that the learner has added a word. `set_up.py` makes or updates what the word
  needs in Anki. It never changes a card template or Styling that someone edited, nor a deck, a
  preset or a schedule that the learner already has. Its one exception is a learner's first add after
  importing our deck: it moves that deck off Anki's Default preset to ours, and can turn on FSRS when
  every review in Anki is of our cards.
  In Settings, `check_up.py` offers the learner both repairs later, and turns on FSRS even when they
  study other decks. Neither changes how many cards a day they see. Choosing a study time there sets the
  daily limits of our two decks, in `study_time.py`, and never a preset or another deck.
  Nothing here deletes a note.
- **Ask before changing my real Anki**: before calling `storeMediaFile`, running `just install-addon`,
  or, in a running app, clicking Add to deck or Save changes, choosing a study time, or clicking
  a fix under “Anki setup”. The sandbox holds nothing of mine, so under `pnpm sandbox` or
  `just sandbox-anki` any of them needs no asking. To try `just install-addon` itself, point `ANKI_BASE`
  at a scratch folder.

### Network, money and secrets

- **The app never reaches a third-party site, except `api.anthropic.com`.** It only builds links to
  click. Only the add-on reaches Anthropic, and only when the learner clicks a button that asks
  Claude, or clicks Add to deck or Save changes, or when Settings checks their key as it opens or
  saves one. No test reaches the network, a real Anki or the real Anthropic API.
  The site loads nothing from another host either: no analytics, font service or embed.
- **Ask before calling the real Claude**, whether by clicking in a running app or from a script such
  as `pnpm eval check --pay`. Every call costs money. Claude is real under `just sandbox-anki` too. Under
  `pnpm sandbox`, Claude replays recorded replies, so there a click needs no asking. Nor does `pnpm eval`
  without `--pay`, which grades the answers that any worktree has paid for. Run it first, and tell me the
  price it gives.
- **No secrets, and no absolute home paths**, in code, config or fixtures. The page can save
  the Anthropic key, check it or remove it, but never read it: no answer, error or log holds one. The
  key is only read from `ANTHROPIC_API_KEY`, or in the add-on from its private folder in Anki's data
  folder. Nothing private goes in the add-ons folder. AnkiConnect is called without an API key.
- **Ask before adding a dependency**, including a dev dependency. Prefer the standard library, then
  first-party code when it is simple to write, because supply-chain security is a pain.

### Hebrew and the dictionary

- **Follow the Hebrew text rules.** Build keys through `packages/hebrew/`, never by ad hoc string
  edits. Display pointed text exactly as its source has it, and NFC-normalize both sides before
  comparing. Never derive the unpointed `Word` field from the pointed one.
- **Never guess.** Missing or ambiguous data leaves a field blank or shows choices.
- **Never download the dictionary, and never load it whole.** I put the kaikki.org JSONL in `data/`.
  It is large, so stream it with `grep`, `head` or `readline`.

## Where code goes

- `packages/` is the TypeScript that the apps share. `packages.md` says what each one may know.
- `apps/editor/` is the Svelte page where a learner makes a card.
- `apps/addon/` is the Python half: the Anki add-on, which is whatever reaches Anki, Anthropic or the
  disk, and the tools around it, such as the sandbox Anki.
- `apps/docs/` is the learner site.
- `tests/` is what several of these test against: real fixtures, sandbox scenarios, and the contract
  between the page and the add-on.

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
- **Don't bind a local that only renames** something already named; inline the access instead. A
  local that names a computed value, or adds meaning, is fine.
- **Add tests with new behaviour, and test each rule once**, in the cheapest test that can state it.
  Don't re-test what carries its own guarantee: the standard library, a dependency, or a module of
  ours with thorough tests. Test that *this* code calls it correctly and handles the edges it
  exposes. Before you plan or write a test, read `.claude/rules/tests.md`, which says which kind to
  write. Fixtures are real data, never invented.

### Comments and docs

Our worry is not too few docs; it is docs that quietly stop being true. Prefer self-documenting code:
a good name beats a comment explaining a bad one. Write the comment the code cannot say, such as a
security invariant, a subtle edge case, or a quirk of Anki or of the Wiktionary data, and give it the
room it needs. If a reader could recover the fact from the code, the types or the test name, leave it
out.

- **Put it on the thing it explains**: the line, or the file header when it holds across the file. A
  decision goes on the file someone would have to edit to reverse it.
- **Don't narrate the design of a function whose signature already shows it.** The shape to avoid is
  a summary line, a blank `*`, then a paragraph of rationale. Keep the summary; drop the paragraph.
  Don't restate the test name above the test, and skip prose that only reassures.
- **Say it once, and briefly.** Name the file that holds a fact, rather than repeat its schema, file
  tree or config values. If a refactor that changes no behaviour would force a doc edit, the doc
  describes mechanism: fix the doc.
- **Record rejected alternatives as one-liners** (`*Rejected: X because Y.*`), but only when someone
  is likely to relitigate the decision. **Mark anything unresolved `**Open:**`** so it is greppable.
- **The README covers what someone runs**, not how the build is wired.

## What the editor says

The editor is for a classmate in a Hebrew class who may never have used Anki. Before you write
anything a learner reads, even as a draft in a plan, read `.claude/rules/writing-for-learners.md`.

## Verifying a change

Run `pnpm lint && pnpm check && pnpm test` before saying a change works, however narrow the change.
While iterating, run one package's tests matching a file name with
`pnpm --filter @anki-hebrew/card test to-note`. Some changes need more:

- **The add-on**: `just lint && just check && just test`.
- **What the editor shows**: the screenshot spec of each section you touched. `editor.md` says how.
- **The site**: a look at `pnpm site`, at a phone's width too.

A change that typechecks but has not been run is not verified. Report what you actually ran; if
something is failing or you skipped a step, say so. A test that fails and then passes unchanged
is a flake: name it in your report, but don't stop to fix it unless asked.

## Plans and PRs

- **`.claude/plans/` holds a plan per multi-step feature in flight**, named for its feature. `ls` it
  before starting a change, and read a plan only when its name covers what you were asked to do. A
  plan is where the work was headed, not a spec: where the code has since moved on, the code wins, so
  say so rather than follow the plan into a design it already abandoned. Improve on its design where
  you see a better way, and say in the PR what you changed.
- **A PR that does a step of a plan also updates the plan.** Run `/plan-advance` before you open the PR,
  without being asked.
- **Keep PRs as small and focused as feasible**, for review and for `git bisect`. We squash-merge, so
  a PR can have as many commits as you want. Use "prefactor" PRs that refactor in anticipation of a
  feature without adding it yet.
- **Keep PR descriptions concise, and fit them to the change.** There is no template: a small fix may need
  only its title, and a complex change may need a longer explanation. Leave out what the diff shows, and
  don't say that the usual checks passed, since CI runs them. Mention testing only when it tells the
  reviewer something more.
- **Before committing, read `git status` and the diff** for secrets, absolute home paths and anything
  from `data/`.
- **Don't touch CI, or the guardrails in `.claude/settings.json`**, unless that is the task.
