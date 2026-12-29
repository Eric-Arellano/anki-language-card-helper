# Tell words with the same English apart

## Context

A Writing card shows English and asks for the Hebrew, and one English word can be several Hebrew ones. Today a learner
is meant to fix that with a “Writing hint”, or with brackets in the meaning. Both ask a beginner to know something they
don't: that Hebrew splits “to know” into לדעת and להכיר, as Spanish does with *saber* and *conocer*, and how the two
differ.

The Writing hint does three jobs, and each has a better answer:

| Problem | Example | When it matters | Answer |
| --- | --- | --- | --- |
| English has two senses | bank, for money or of a river | From the first word | Brackets or a picture, as today. The learner can see this one. |
| Hebrew splits what English doesn't | “to know”: לדעת or להכיר | From the first word, since the card teaches too much | An exact meaning on every card, and a line in the form that says so |
| Two Hebrew words are both right | “here”: פה or כאן | Once the deck has both | The card names the other word |

So with few words the meaning has to be exact, and with many the deck itself knows which words compete. No AI is needed
for either, and the Writing hint goes away. The Reading hint is in `hints-and-examples-without-claude.md`.

### What was established

Measured on 2026-12-28, on my deck's 115 words (read-only), the local index and a public list of frequent words:

- **Most Writing hints guard against words the deck doesn't have.** Of my 12, which AI wrote, only those of כביש and
  דרך tell apart two words in my deck. The cars and boats there use brackets already.
- **Clashes grow with the deck.** In a deck of the most frequent words, with all of Wiktionary's everyday meanings, 26%
  of 250 words, 29% of 1,000 and 35% of 3,000 share English with another word and have no brackets that differ. That
  is likely high, since learners keep fewer meanings, but it is too many to write by hand.
- **`senseKeys` misses plain matches.** “to walk, go” doesn't match “to go”, “a road or street” doesn't match “road”,
  and “To know (a fact).” keeps a stray space. Of 42 well-known splits, it matches 22 in Wiktionary's wording, and 32
  once these are fixed. Most of the other 10 have different English, like “to ask for”, so their cards are clear.
- **Wiktionary often states a split in its Hebrew entries**: “To know (a fact)” and “To know (someone)”.
- **It states more in its English ones.** Their translation tables give Hebrew words for each sense: under “know”, ידע
  is “be justifiably certain or sure about” and הכיר is “be acquainted or familiar with”. True synonyms share a row, as
  למה and מדוע do.
- **Those tables are quiet enough to show, once the other word's Hebrew entry also gives that English.** They then say
  something for 30 of 143 common words, and by my reading 24 of the 30 are useful. They catch 15 of 20 well-known
  splits, and miss “to ask”, “to wear”, “to win”, “to meet” and “class”. The list this replaces, of every Hebrew word
  with the same English, showed for 81 of my 115 words.
- **An example's English on the Writing front settles only about half the words I looked at**: “I know the answer”, but
  not “We have a car”.

Deleting the Writing hint from the note type, tried in throwaway collections on Anki 26.9:

- **It needs a full sync on every device.** It keeps every card.
- **Anki rewrites a card that still names a deleted field.** The Writing card then matches no version that
  `set_up.py` knows, so the card helper takes it for one the learner edited, and never updates it again. Updating the
  card first avoids this, and needs no full sync.
- **Two learners must both delete it before they share a deck again.** Otherwise the imported words land in a second
  note type, “Hebrew+”, where the card helper can't find them.
- **Two people have the add-on.** Its one release has two downloads, so this will never be cheaper.

## Decisions

### Two words in the deck

- **The card names the other word.** Where two words list the same English, the Writing front says “car, not אוטו”, and
  every back says “car, also אוטו”. The card helper fills this in, since it is a fact about the deck and not a guess.
  - *Rejected: brackets someone writes, because a beginner doesn't know the difference, and true synonyms have none.*
  - *Rejected: accepting either word, because the learner could always type the one they like.*
  - *Rejected: an example's English on the front, because it can't separate synonyms and makes every review longer.*
  - *Rejected: the first letter, because it teaches nothing, and in my old Spanish deck cards with such a hint still
    failed 9.1% of reviews, against 8.2% for Writing cards as a whole.*
- **Each meaning names its own**, so לבוא says “not לרצות” only beside “to want”.
- **Brackets still win.** A meaning whose brackets already tell it apart, by `asidesTellApart`, names nothing. So the
  learner who writes “car (formal)” gets that on the card instead. A plain “car” beside it still names the other.
- **Adding or saving a word updates the others too**, because a new רכב makes the older card of מכונית unclear as well.
  The review shows it first, and one Undo takes it all back. *Rejected: only the new word, because the learner must
  remember which came first. Rejected: a second click, because it would come up on too many words.*
- **Only the names in another word's `Meanings` ever change**, and only where the field reads back exactly as the card
  helper writes it. The review says so when it leaves a word alone.
- **The names live in `Meanings`**, as prepositions do, so there is no new field and no full sync. They read correctly
  as “also אוטו” where our Styling doesn't reach, such as the Browse table or a Styling the learner edited.
- **A name isn't the learner's to edit, so it never counts as an unsaved change.** Each save writes the current ones.
  A word deleted in Anki stays named until then, which is harmless.

### The first word

- **A meaning says how much of the English the Hebrew covers**, as “to know (a fact)” does. It shows on every card, so
  it teaches where a hint on one card only warned.
- **Claude adds such brackets where everyday Hebrew uses another word for part of the English**, or where the word is
  formal or slang. It never invents a difference between true synonyms, since the cards name those.
- **Claude isn't told what is in the deck**, because it knows the other words, and the cards handle the deck's own.
- **The form says when Hebrew has another word, in one quiet line under the meaning.** It is never amber, since nothing
  is wrong. It isn't on the cards, where the meaning's own words do the job. It shows at most three words, and none
  that the deck's notice already names.
- **The line comes from our own short list, and otherwise from Wiktionary.** Ours is for the well-known splits that
  Wiktionary misses. A fluent Hebrew speaker checks each entry before it ships, because I can't.
- **Wiktionary's are shown only when both directions agree**: the learner's word is in the English page's table, the
  other word is in another row, and its Hebrew entry gives the same English. *Rejected: every Hebrew word with the same
  English, because it is mostly noise and says nothing of the difference. Rejected: a list of frequent words to filter
  by, because the agreement does most of that work with no more data to ship.*

## PR 1: Match more words that share English

- `senseKeys` in `packages/card/src/checks/meanings.ts` gives each sense in a list that starts with “to” its own “to”,
  splits at “or”, stops at a colon, and trims what brackets leave.
- `findSameMeaningNotes` searches Anki without the “to”, since a deck's “to walk, go” doesn't hold “to go”.
- `homographsOf` uses the same keys, so check that no reading it should list goes missing.
- Tests on real meanings: ללכת beside לנסוע, כביש beside דרך, and the definitions of ידע.

## PR 2: Name the other word on the card

- `packages/card/src/checks/meanings.ts` gains a pure function: for each of a word's meanings, which of the deck's words
  to name. `meanings/html.ts` writes and reads them after the preposition, and `fieldTexts` in `check.ts` leaves them
  out of what Claude gets.
- The Styling turns “also” into “not” on the Writing front. I edit it in Anki, and then `pnpm snapshot-note-type`.
- `SameMeaningNotes.svelte` moves under the meaning it is about, and is never amber: “Your deck has another word for
  “car”: אוטו. This word's Writing card will say “not אוטו”. To learn the difference too, write it in brackets, like
  “car (formal)”.”
- If the search fails, the word saves with the names it had, and the notice says that the search failed.
- `/he/cards/`'s “Words with the same English meaning” starts from the idea that Hebrew can have two words where English
  has one, and shows a named word, with a new picture. `/he/better-cards/` follows.
- Tests: several meanings, brackets on one side only, a preposition and a name on one line, a round trip through
  `Meanings`, and no unsaved change on opening a word whose names are out of date. The screenshots of `same-meaning`
  move to `meanings`.

## PR 3: Update the other words too

- The requests that add and save a word also carry the other words to change, each with its note ID, its `mod` and its new
  `Meanings`. `writes.py` takes no other field for them, checks each as `save_note` does, and refuses the whole request
  if one has changed in Anki. The page then searches again and goes back to the review.
- A save compares the word's old meanings and its new ones, so a word that stops meaning “car” is no longer named.
- `SaveReview.svelte` adds a line for each: “מכונית will change too. Its Writing card will say “car, not רכב”.” Two
  presses of Cmd+Enter still add the word.
- The notice from PR 2 says that both cards will name each other. `AGENTS.md`'s rule on writes and `/he/privacy/` say
  that these buttons can change other words with the same English.
- Tests: the cases in `tests/contract/page-writes.json`, one Undo, a word changed in Anki meanwhile, a note of another
  type, a field other than `Meanings`, and a `Meanings` edited by hand.

## PR 4: Have Claude make the meaning exact, not write a Writing hint

- “Suggest with Claude” writes the Reading hint and examples only. What `suggest.ts` says of a good Writing hint moves to
  the rules for a meaning's English in `meaning-rules.ts`, which today allow brackets only to tell a word's own meanings
  apart.
- `check.ts` asks for brackets where a meaning covers more than the Hebrew does, like “to know” for לדעת, and drops its
  rules for the Writing hint.
- The evals' Writing hint cases move from `suggest` to `meanings`, with new ones for לדעת, for זקן, and for כאן, which
  should get no brackets. `suggest-sefer.json` and `check-kelev-planted.json` are recorded again. **Both cost money, so
  ask me first.**

## PR 5: Remove the Writing hint

- Lands once I have done the first of the steps in “Moving our cards”.
- The field goes from `note-type.ts` and the Writing card's front and back, with a new recorded version of each, and
  from everything that reads them. `pnpm snapshot-note-type` and the fixtures are taken again from Anki after the field
  is deleted there, since a fixture is real data.
- `find_fields_problem` in the add-on accepts a leftover “Writing hint”, and nothing else it doesn't know. So the card
  helper works before and after the field is deleted.
- `/he/better-cards/` has one kind of hint. Where the form then puts that hint is open, in
  `hints-and-examples-without-claude.md`.

## PR 6: Say when Hebrew has another word, from our own list

- A line under the meaning: “Hebrew has another word for “to ask”: לבקש, for something you want.” When the meaning has
  no brackets, it goes on: “To say which one yours is, add to the meaning, like “to ask (a question)”.”
- The list is a typed constant in `packages/card/src/checks/`, by English, with each Hebrew word and when to use it.
  It starts with the splits that Wiktionary misses: “to ask”, “to wear”, “to win”, “to meet” and “class”.
- Claude can draft the entries once, while we build this. Nothing asks Claude as the learner works.
- Tests: a word on the list, one whose other word the deck has, and one that isn't on the list. Screenshots of
  `meanings`.

## PR 7: Fill in the rest from Wiktionary's translations

- I download kaikki.org's English file into `data/`, as I do the Hebrew one. A script streams it, and keeps one line for
  each row of a translation table that has Hebrew: the English word, its part of speech, the sense, and the Hebrew words.
- That small extract is what a release ships. `dictionary-source.json`, `just upload-dictionary`, `release.yml`, the
  license text and the README's steps cover it beside the Hebrew file.
- The index gains a table of the rows where both directions agree, worked out as it is built. `senseKeys` moves to
  `packages/dictionary/src/senses.ts`, because `dictionary` can't import `card`. `INDEX_SCHEMA_VERSION` becomes 11, in
  `build.ts` and in the add-on's `dictionary.py`.
- The page asks for them with a word's dictionary entries, in `entries.ts`, `dictionary.py` and
  `testing/local-index.ts`. The other word shows as its Hebrew entry gives it, a verb by its infinitive, and the sense
  is quoted: “Hebrew has another word for “to know”: להכיר, “be acquainted or familiar with”.”
- `AGENTS.md`'s rule on the dictionary names the second file.
- Tests: the contract cases in `tests/contract/page-files.json`, the Python test that both sides agree, and fixtures cut
  from the real file for “know”, “why” and “spade”.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- PR 2, 3, 5 and 7: `pnpm build`, then `just lint && just check && just test`.
- Each PR that changes the editor: the screenshot specs of `meanings`, `hints-and-examples` or `save`, looking at each
  new image. Each PR that changes the site: `pnpm site`, at a phone's width too.
- In `pnpm sandbox same-meaning`, add רכב meaning “car”. The review names the words that will change, their Writing cards
  then say “not רכב”, and one Undo takes back everything. “car (any vehicle)” names nothing on its own card.
- On a phone, a Writing front with a named word still fits above the keyboard.
- For PR 7, read what the line says for 50 common words. If fewer than about 3 in 4 help, ship only our own list.
- Before PR 5 is released, run the steps below in two `just sandbox-anki` profiles that share a deck.

## Moving our cards

These are mine to do, in this order. My partner's Anki needs steps 2 to 4 as well, on the same evening, with no deck
shared until both are done.

1. With PR 3 and before PR 5, open each of my 12 words that have a Writing hint. Put what is worth keeping in the
   meaning's brackets, as “where (at what place)” for איפה, and let the rest go. Saving כביש also makes it and דרך name
   each other.
2. Install the release that has PR 5, and add or save a word. That updates the Writing card, which has to come before
   step 4.
3. Sync every phone and computer.
4. In Anki, choose Tools › Manage Note Types, select “Hebrew”, click “Fields”, and delete “Writing hint”. Then sync,
   and choose to upload. On the phone, choose to download.
5. Send my partner the deck, which brings him the new meanings.

Then a last small PR has `find_fields_problem` stop accepting the old field.

## Left out

- **Naming words across a whole deck at once**, such as one just imported. Each word catches up the next time it or a
  word like it is saved.
- **Noticing in a review that the learner typed the other word.** Add-ons don't run on a phone, and the card already
  names it.

## Open

- **Open:** how large kaikki.org's English file is, and whether it gives each Hebrew translation its sense, as
  Wiktionary's pages do. Look at one entry with `head` before building PR 7 on it.
- **Open:** who checks our own list. PR 6 waits for them.
- **Open:** whether anyone else installs a release that still has the Writing hint before PR 5 is out. If so, the check
  in `anki-set-up-and-study-time.md` must tell them how to delete the field.
