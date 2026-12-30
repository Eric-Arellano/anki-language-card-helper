---
paths:
  - "apps/docs/**"
---

# The learner site

`apps/docs/` is the learner site, published to GitHub Pages: what the app is and how to use it, for
the classmate in `writing-for-learners.md`, whose rules every page follows. Developers read the
README instead.

- Keep why apart from how. The home page and the menu's “About” group say what the cards and the card
  helper are, for a visitor deciding whether to use them. Every other page says how to do something, for
  a learner who has decided, and doesn't sell it.
- The menu shows on every page, the home page included. After “About”, each group is a task, with the page
  every learner needs first and the optional ones after it. A needed page's “Next” link skips the optional
  pages. *Rejected: a group of everything optional, because a learner looks for a task.*
- The home page, `he/index.mdx`, is a pitch with one idea: Hebrew flashcards without the busywork.
  A visitor tries the cards before reading about them. How the cards are designed goes on
  `he/cards.mdx`. The card helper shows its own features, so a new one goes on the home page only if
  it changes the pitch.
- `he/get-started.mdx` takes a learner from a link to the card helper's first screen. It ends with
  what to set up later, in a line or two each. It doesn't explain decks or settings. Fixing an installation and
  updating go on `he/help.md`.
- The site has a learner try about 10 words before they make an account or pay for anything. If they like
  studying with Anki, recordings and Claude come next, because both are saved in each word, and a learner who
  waits has more words to go back to. A phone and a better voice work for every card at once, so they can wait.
  *Rejected: setting up everything first, because most people would quit before their first word. Rejected: only
  calling each one optional, because a learner would find out about recordings after making 50 words.*
- `he/adding-words.mdx` is the guide to the card helper. It takes the form in the order a learner fills
  it in, with only what a word needs, so a first word looks as short as it is. `he/better-cards.mdx` has the
  optional parts, and says when each is worth the time. Neither lists features, or repeats the help beside
  a field.
- Lead with the learner's problem, not with the tool that solves it, and say what Anki and Claude are
  where a page first names them. Many visitors have used neither.
- Number the steps, with one action in each, and show a picture wherever the learner must find something
  on screen. Write each step on one page, and link to it from the others.
- Link to Anki's, Apple's, Microsoft's or Google's help for what isn't particular to these cards, unless a
  learner needs it to go on.
- A link's words say what the reader gets, like "See every kind of card". A page's title isn't the
  subject of a sentence, as in "How the cards work shows every kind of card".
- Say "past tense", not "past". A learner often knows a verb's past tense and not its infinitive, so
  an example starts from the past tense.
- Say what the learner need not know how to do. Where the card helper asks for something hard,
  such as a hint or a preposition, the page says it's optional or that Claude can write it.
- Its pages are Markdown in `src/content/docs/`, in a folder per language. A page becomes
  `.mdx` only to use a component: Starlight's, such as Steps, or ours in `src/components/`. The
  logic of one of ours goes in a `.ts` file beside it, since `pnpm check` doesn't read `.astro`.
- `/refresh-showcase` retakes the pictures and cards in `src/assets/showcase/`. A picture of Anki's
  own windows, which `just anki-screens` writes, and a picture taken by hand go in `src/assets/`, in a
  folder named for its page. Crop one taken by hand to what its step is about, which also leaves out names,
  devices and networks, and circle what to click.
- A published URL never goes away. `scripts/published-paths.ts` lists them, and `pnpm test` fails
  when one leads nowhere or a new page isn't listed.
- `pnpm test` fails on a link within the site that leads nowhere. After you add a link to another
  site, run `pnpm site:check-external-links` too.
