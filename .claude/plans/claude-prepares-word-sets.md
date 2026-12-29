# Claude prepares a set of words to finish

## Context

Making cards one word at a time is slow when what a learner wants is a set: "animals", "family", "the
colors". In the card helper, they should type that, look over a list of words from Claude, and have
each one filled in but for its picture. They finish each word in the editor and add it, as today.

It is for any learner with Claude turned on. Without Claude, nothing about it shows, unless a set is already
under way.

### What was established

I looked up about 125 beginner words, from eleven sets such as animals, jobs and clothes, as the
editor does.

- **Most ambiguity needs no one's decision.** Only 33 words had one entry and nothing to choose, and
  77 had several entries. But the English usually settles which: a "dog" isn't the name Caleb, though
  both are כלב. The app's conventions settle more: "shoes" becomes נעל, with its plural among the forms.
- **What's left is of many kinds**, and no list of them will be complete:

  | What isn't settled | For example |
  | --- | --- |
  | What belongs in the set | Does "family" include in-laws? |
  | Which of several everyday words | "Chicken" is עוף or תרנגול. |
  | One word or two | מוֹרֶה and מוֹרָה, a man and a woman who teach, are spelled the same. 34 of the words had an entry with a feminine. |
  | Which form is the word | Numbers have a masculine and a feminine, and counting uses the feminine. |
  | Where the app files it | All 13 countries came out as Other, which never quizzes gender. |
  | A word with two meanings | אחות is "sister" in one set and "nurse" in another. |

- **The pass-through already carries such requests.** It allows any answer schema, but only one user
  message, no tools, and at most 16,000 tokens back.
- **A note's fields are enough to open a word in the editor.** `draftFromNote` in
  `packages/card/src/from-note.ts` turns them back into a draft.
- **`noteToSave` in `packages/card/src/to-note.ts` gives those fields from a draft**, exactly as the
  editor saves them. But while a required input is missing, the inputs fill no field, not even `Word`.

## Decisions

### Who does what

- **Claude only answers questions, and the app does the work.** Claude returns words and choices in a
  fixed shape. The app looks words up, fills them in and shows the list. Only a click on “Add to deck”
  adds a word. *Rejected: a Claude Code skill or any other agent, because it could reach the rest of
  the computer, only I could use it, and it does nothing here that the app can't.*
- **Niqqud never comes from Claude.** Claude picks a Wiktionary entry or form by its number, and the app
  copies the pointed text. A variant that is a phrase is several such picks.
- **The deck isn't sent to Claude.** The app itself unticks a word already in the deck. If the deck has
  the word with another meaning, its row says so and opens that word instead.

### Rounds, not a conversation

- **Each call holds everything Claude needs, in one message**: the request, the list so far with
  Wiktionary's numbered entries, what the learner left out, and their answers. So the pass-through's
  rules don't change, and a set can go on after a restart, since there is no transcript to keep.
  *Rejected: sending the conversation back each time, because it grows with each turn and says less
  clearly what the list now is.*
- **One click runs up to three calls**, with lookups in between:
  1. Claude lists the words.
  2. Given their entries, Claude settles each word: its entry, its meanings and any variant. It may name
     more words to look up, such as another spelling, or the noun in a variant's phrase.
  3. If it named any, Claude settles those too.

  *Rejected: giving Claude a lookup tool, because it would loosen the pass-through, and
  what a click costs would have no limit.*

### Questions

- **Claude asks when the answer changes the cards and Wiktionary doesn't settle it**, and only about
  what is in the list or a pattern across it. The prompt gives that test, with a few varied examples
  rather than a rule for each kind of word. A rule goes in only once an eval shows Claude getting that
  pattern wrong.
- **Every question has the same shape, so one component shows them all**: the question, the words it is
  about, two to four choices, one of them recommended, and “Something else” to type an answer. It knows
  nothing of gender or countries, so a kind of question I haven't thought of needs no new code.
- **The list already follows the recommended answers.** A learner who agrees goes straight on. Changing
  an answer offers “Update the list”, which is another round. *Rejected: asking before showing a list,
  because a beginner can judge "עוף or תרנגול?" better beside the words.*
- **A box under the list takes any other change**, such as "add cousins". It is a round too, so there is
  no separate chat.
- **Doubt about one word's entry is left to the editor.** The word stays in the list, marked as needing a
  choice, and opens with Wiktionary's entries to pick from, as any typed word does.

### Preparing and finishing

- **Preparing is a second click, on the words still ticked, and shows its cost first.** For each word the
  app fills in the entry, then asks for a verb's prepositions, for examples, and for a Reading hint where the
  word needs one, with the prompts the editor's buttons use. A word that fails says so and can be tried again.
- **Claude's check stays where it is, in “Check and add”.** By then the word has everything the learner
  changed. *Rejected: checking while preparing, because the word would be checked and paid for twice.*
- **Words are added one at a time, from the editor.** *Rejected for now: a button that adds them all,
  because mistakes are easier to miss.*
- **The learner picks every picture.** *Rejected: searching Google Images for them, because its
  robots.txt disallows it; Image Playground, because macOS 27 no longer lets a program ask for an image;
  and emoji or Wikipedia's lead photo, because I'd rather choose.* Forvo stays by hand too, since it
  refuses automated requests, and the editor already finds a recording once it is downloaded.
- **Several sets can be unfinished at once.** Each goes by what the learner typed, such as "animals", so
  there is nothing to name. A set stays until the learner removes it, which asks first, since its words
  were paid for.
- *Rejected: a page to browse every word, because Anki's Browse does that, and typing a word already
  opens it. The set's own list shows what it added.*

### Where it lives

- **The card helper's top bar gains two tabs at its start, “Word” and “Word sets”.** A set
  outlives any one word, so it needs a place of its own. The open tab is underlined, as “Settings” is in
  `TopBar.svelte`. The tabs, “Guide” and “Settings” fit on one line in a 390-pixel window, with nothing
  behind a menu, so each label is a word or two.
  - *Rejected: the tabs as a filled switch, because it draws more attention away from the word.*
  - *Rejected: a route for each screen, because the window refuses to load any URL but the editor's.*
  - *Rejected: a button on the “New word” screen, because it is out of reach once a word is started.*
  - *Rejected: a home screen to choose from, because it adds a click before every word.*
  - *Rejected: a window of its own, because the two would have to keep in step.*
- **The tabs show once Claude is on and the learner has added a word**, or while a set is unfinished, since
  finishing a prepared word doesn't need Claude. A learner making their first card sees neither tab.
- **A set's word opens in the “Word” tab**, so there is only ever one editor and one word in progress. A line
  above the word names the set and how far along it is, and links back to it. Opening a word while another is
  unfinished asks first, as “Start a new word” does.
  - *Rejected: an editor inside the “Word sets” tab, because it would need a second word in progress.*
  - *Rejected: the list in a column beside the word, because the editor uses nearly the whole window.*

## What the learner sees

1. **The “Word sets” tab** has a box to say what the next set is about, and under it each set, with how many
   of its words are left.
2. **A set's list** has Claude's questions at the top, then a row for each word: a tick box, the pointed
   word, its meanings, any variant, and why it is unticked if it is. Under it are the box for changes and
   the button that prepares the words.
3. **The same list then tracks progress.** Each row says whether the word is being prepared, needs a
   choice, or was added. “Open” shows it in the “Word” tab. Once it is added, “Next word” opens the set's
   next one, and “Start a new word” leaves the set for a word of the learner's own.

## PR 1: Claude settles a list of words

The prompt, the answer's schema, the guards on it and the rounds, with no UI yet.

- The guards drop a pick that names no entry, any niqqud Claude wrote, and a word listed twice.
- `pnpm eval sets` has cases of three kinds, since asking too much is as bad as asking too little:
  - sets with something to ask, one for each row of the table above;
  - plain sets, such as food, colors and everyday verbs, where any question is a mistake;
  - a changed answer, and a typed change, which must leave the rest of the list alone.
- The eval also measures what a round costs, for the buttons to show, and how many words fit in one.

## PR 2: Make a set in the card helper

- `AnkiSetup.hasAddedWord` tells the page whether the learner has added a word.
- The two tabs, and what the learner sees above. As with Settings, the tab that is hidden stays mounted, and
  the hidden editor hears nothing on the whole window (`keepFromHiddenEditor` in `+page.svelte`).
- A few words are prepared at once, and leaving the list doesn't stop them.
- The site's privacy page says what a set sends. In `AGENTS.md`, the rule on reaching Claude says one
  click may make several calls.
- Until PR 3, a set lasts as long as the window or tab.
- Screenshot tests need recorded replies, which cost a few calls. Ask first.

## PR 3: The add-on keeps the sets

- Requests that read the sets, keep one and remove one, in the add-on's private folder and per profile,
  beside the word in progress. The word in progress also says which set it came from.
- Each prepared word is kept as its note's fields, and the set has a format number of its own.
  *Rejected: keeping drafts, as the word in progress does, because an update of the add-on drops them,
  and here that would lose words the learner paid for.*
- Preparation that Anki interrupted waits for a click, since it costs money.

## PR 4: The site shows a set

The home page's part about Claude says what a set is, with a picture from `pnpm showcase`.

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test`, and
  CI's Screenshots job.
- In the sandbox, make a set, change an answer, prepare it, and finish one word. Start a second set, and go
  back to the first. In
  `just sandbox-anki`, choose
  File → Switch Profile halfway through a set, open the profile again, and confirm it is all there.
- With my key, asking first, make a set of each kind in the table and two plain ones. Confirm that the
  questions are ones I'd want, and that a plain set has none.

## Open

- **Open:** whether a set says how long its words take to come up. At about 10 minutes a day
  (`anki-set-up-and-study-time.md`), a learner starts 5 new cards a day and only 1 Writing card, so the Writing
  cards of a 20-word set take 20 days. A learner may expect to study the whole set tonight.
- **Open:** what the set keeps for a word still missing a required input, such as one that needs a
  choice. Its fields would lose the word, and any hints and examples paid for would come back without
  it. Settle this before PR 3 fixes the set's format.
- **Open:** whether to remember a learner's answers for their next set. Wait to see whether the same
  questions come back.
