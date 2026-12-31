---
paths:
  - "apps/docs/**"
---

# The learner site

`apps/docs/` is the learner site, published to GitHub Pages: what the app is and how to use it, for
the classmate in `writing-for-learners.md`, whose rules every page follows. Developers read the
README instead.

- Keep why apart from how. The menu's first two pages say what the cards and the card helper are, for a
  visitor deciding whether to use them. Every other page says how to do something, for a learner who has
  decided, and doesn't sell it.
- The menu shows on every page, the home page included. “Start here” holds only what every learner needs, in the
  order they need it. Each group after it is a task. *Rejected: a group of everything optional, because a
  learner looks for a task.*
- One page covers a task on every device, with a tab for each. The tabs share the key `device`, so a learner
  picks their device once. *Rejected: a page for each device, because the same task was then on two pages.*
- The home page, `he/index.mdx`, is a pitch with one idea: flashcards made for Hebrew. It opens with
  what is hard about Hebrew, and each problem follows one word from typed to studied. The page states a problem
  and never asks a question of its own, since a visitor can't tell it from one the app asks. Nothing below
  repeats a problem. How the cards are designed goes on `he/cards.mdx`. The card helper shows its own features,
  so a new one goes on the home page only if it changes the pitch.
- `he/get-started.mdx` takes a learner from a link to the card helper's first screen. It ends with
  what to set up later, in a line or two each. It doesn't explain decks or settings. Fixing an installation and
  updating go on `he/help.md`.
- The site has a learner try about 10 words before they make an account or pay for anything. If they like
  studying with Anki, recordings come next, because each is saved in a word, and a learner who waits has more
  words to go back to. A phone and a clearer voice work for every card at once, so they can wait.
  *Rejected: setting up everything first, because most people would quit before their first word. Rejected: only
  calling each one optional, because a learner would find out about recordings after making 50 words.*
- Claude is optional but useful, and a page that mentions it is honest about both. Setting it up is hard enough
  that many learners won't, so a page in “Start here” mentions Claude only where it says what to set up later.
  `he/claude.mdx` helps a learner decide: everything Claude does for a word, then the cost and the work of turning
  it on. When Claude learns to do something new, add it there.
- `he/adding-words.mdx` is the guide to the card helper. It takes the form in the order a learner fills
  it in, with only what a word needs, so a first word looks as short as it is. `he/better-cards.mdx` has the
  optional parts, and says when each is worth the time. Neither lists features, or repeats the help beside
  a field.
- `he/studying.mdx` is what a learner does each day. What they change once, such as their study time, goes on
  `he/study-settings.mdx`.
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
  such as a preposition, the page says it's optional. Where the card helper does the hard part, such as the
  Reading hint, the page says so.
- `he/privacy.md` makes a few short promises, for a visitor deciding whether to trust the card helper. Change it only
  when a promise would stop being true, such as when Claude gets something new. It doesn't list each button that
  changes the deck, or each thing the card helper keeps on the computer.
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
