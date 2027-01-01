# List the words in the deck that the app can now improve

**Optional.** Don't start this before an update leaves more old words behind than I would open by hand. See “When to build it”.

## Context

I keep improving what the app fills in, such as tricky forms and the Reading hint. New words get each improvement, but an old word
gets it only if someone happens to open it. Today I keep a list by hand, such as the one in “Reworking my deck” of
`detect-tricky-forms.md`.

Settings would list those words, each with a link that opens it. The learner still reviews and saves each one.

### What was established

- **My own deck needs little.** Of its 115 words, the verbs in `detect-tricky-forms.md` are the largest group, and there are 7.
- **Opening a word already shows what it lacks.** The app asks for a missing Reading hint, and `tricky-forms-ui.md` fills in a
  form that it finds. So a list needs no second set of rules.
- **Wiktionary differing from a word isn't an improvement.** 17 of the 105 words that match an entry differ from it, because I
  chose or changed something. They would stay in the list for good.

## Decisions

- **A word is in the list when opening it would fill something in, or ask for something.** It goes by the code that the form itself
  uses, so each later improvement joins the list without a new rule. *Rejected: a list of improvements with a version for each,
  because every change would have to remember to add to it.*
- **A word leaves the list once it is saved**, since nothing is left to fill in or ask. So nothing records what was done. A
  tricky form that is off counts as done, and so does a declined Reading hint.
- **Each row says what the word would get**, such as “שולחן: a card for שֻׁלְחָנוֹת טוֹבִים”.
- **It is in Settings, and runs only when the learner asks**, because it reads the whole deck and looks up each word. It says nothing
  while there is nothing to improve. *Rejected: a message as the app opens, because it would interrupt adding a word.*
- **It changes nothing by itself.** *Rejected: one button that adds every card, because the learner wouldn't review them, and many
  new cards would arrive on one day.*
- **Open:** whether what only Claude can add belongs here, such as a comment. Each one costs money to find, so it is out for now.

### When to build it

Build it once either is true:

- an update changes more than about 20 words in my deck or my partner's;
- a learner other than the two of us has an older deck when a new kind of form is released.

Until then, a PR that improves old words names them in its description, and I open them by hand. If neither has happened once
`detect-tricky-forms.md` is done, delete this plan.

## PR 1: Say what opening a word would change

- A function takes a held note and what the lookups found, and returns what the form would fill in or ask for. The rules are now in
  `tricky-forms.svelte.ts`, `reading-hint.svelte.ts` and `draft-blocker.ts`, which then call it.
- Nothing the learner sees changes. The tests of the rules that move go with them.

## PR 2: List the words in Settings

- A button in Settings reads the deck with `findNotes` and `notesInfo`, runs the function on each word, and shows the list as it
  grows.
- Each row opens its word, as “Edit” in the deck's words does.
- Time it on my deck first. If it takes more than about 10 seconds, the add-on needs one request that looks up several words.
- The site: a section in `study-settings.mdx`.
- Tests: unit tests for a word with nothing to improve and for each reason. One component test, from the button to an opened word. A
  screenshot of the list.

## Verification

- `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job.
- On my real deck, which this only reads: compare the list with the words I know lack something. Open three, save one, and check that
  only that one leaves the list. Ask me before saving.
