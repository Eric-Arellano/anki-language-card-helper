# Link to Tatoeba and Pealim, for help without Claude

## Context

Many learners won't want to use AI. Without Claude, examples and a verb's prepositions are left to them, and a link to
the right page of another site is the most the app can offer.

`draft-the-reading-hint.md` covers the Reading hint, which needs no AI. `tell-same-english-words-apart.md` covers two
Hebrew words with the same English.

| Claude's job | Without Claude today | After this plan | Still needs Claude or the learner |
| --- | --- | --- | --- |
| Examples | A warning when one lacks the word | A link to Tatoeba | Choosing or writing one |
| A verb's prepositions | Wiktionary names them for 104 of 2,281 verbs | A link to Pealim | Matching each to a meaning |

### What was established

Measured on 2026-12-27 and 28:

- **Pealim names a verb's preposition only sometimes**: for לחכות, להשתמש, להתקשר and לשמור, but not for לדבר,
  לעזור or לפחד. For להתקשר it says אל, where my card has לְ־.
- **Tatoeba has 213,114 Hebrew sentences**, and 173 results for כלב. The fetched page didn't include the
  sentences themselves, so nobody has judged them yet.

## Decisions

- **Examples get a link to Tatoeba.** *Rejected: shipping Tatoeba's sentences, because of the work and size.
  Rejected: Wiktionary's own examples, because only about 33 of my words have a short one, and some are
  biblical or odd. Rejected: Reverso Context, because it refused the automated request, so it is unchecked.*

## PR 1: Link to Tatoeba and Pealim

- Lands after `optional-parts-in-one-section.md`, which makes the Examples row that the Tatoeba link goes in.
- `LINKS` in `apps/editor/src/lib/links.ts` gains Tatoeba:
  `https://tatoeba.org/en/sentences/search?from=heb&to=eng&query=…`. Its link goes in the Examples row, once
  the row is open.
- `PrepositionHelp.svelte` links to Pealim, saying that Pealim names the preposition for some verbs.
- `/he/cards/` offers both beside Claude, and `/he/privacy/` adds Tatoeba to the sites it links to.
- Before merging, I look at Tatoeba's results for a noun, a verb and an adjective. If they are poor for a
  beginner, the link is dropped.

## Verification

- `pnpm lint && pnpm check && pnpm test`, and the screenshot specs of `meanings` and of the section that holds the
  examples. Look at each new image.
- `pnpm site`, at a phone's width too.

## Left out

- **Shortening long definitions without Claude.** 2,147 of 16,217 run over 60 characters, and the one for כלב runs
  over 100. It would be the next gap to close for a learner without Claude.
