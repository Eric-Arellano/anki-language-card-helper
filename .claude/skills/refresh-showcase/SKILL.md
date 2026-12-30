---
name: refresh-showcase
description: Recapture the screenshots and the home page's cards in `apps/docs/src/assets/showcase/`, which the site and the README show, from the sandbox
---

Everything in `apps/docs/src/assets/showcase/` goes stale silently when the editor or the card
templates change. It is illustrative, so refresh it when it would mislead, not on every change.

1. Run `pnpm showcase`. It needs what `pnpm test:screenshots` needs, Docker and `oxipng`, and
   rewrites everything from the sandbox, with Claude's recorded replies, so it costs nothing and
   asks nothing of the human. To rewrite one kind, name its spec in `apps/editor/e2e/`, as in
   `pnpm showcase showcase-cards`:
   - `showcase-card-helper.ts` takes the pictures of the card helper.
   - `showcase-cards.ts` takes the pictures of the cards.
   - `showcase-try-cards.ts` saves the home page's cards.
2. Look at each image it rewrote.
3. Reread what the site says against what each now shows: the alt text and labels, and the prose
   around them, in `apps/docs/src/content/docs/he/`'s `index.mdx`, `get-started.mdx`,
   `cards.mdx`, `adding-words.mdx`, `better-cards.mdx`, `recordings.mdx`, `study-settings.mdx` and `claude.mdx`,
   and in the README. `apps/docs/src/components/try-cards.ts` holds what the home
   page says about each card.
4. Open `pnpm site`, and pick each problem on the home page, at a phone's width too.

A new image comes from a state the sandbox reaches. If it needs a Claude reply that
`tests/fixtures/claude/` lacks, recording one costs a call: ask first. A new word on the home page needs an
entry in the fixture dictionary, `tests/fixtures/kaikki/`.
