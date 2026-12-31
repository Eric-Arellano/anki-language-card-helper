# Ready-made word sets, such as animals and colors

**Order**: PRs 1 and 2 in parallel, then PRs 3 and 4 in sequence, then PRs 5 to 8 in parallel.

This comes after `word-sets.md`'s “Make a set by typing its words” and `fill-in-with-claude.md`'s “Run each of Claude's
steps on a draft”, and after `card-preview.md`. My textbook's words come first, since only my partner and I use the app
so far.

## Context

I showed my first Anki setup to my shul's basic Hebrew class. People thought it was cool, and were very intimidated. The
card helper made it easier to make a card, but a newcomer still starts from an empty deck.

A ready-made set is a topic's words with their cards already made: niqqud, forms, a picture, an example, and sometimes
a recording. The learner picks a set, unchecks the words they don't want, and adds the rest with one click. I want sets
for some topics myself.

`word-sets.md` plans the sets that a learner makes. Both kinds share the “Word sets” tab and its list.

### What was established

On 2026-12-31, I took 214 likely words from 12 beginner topics, such as animals, family and weather:

- **Wiktionary has an entry for all 214.**
- **Wikimedia Commons has a recording of 206**, among the 3,633 Hebrew ones that volunteers made with Lingua Libre. 81 of
  the 214 have one under CC0. Most of the others are CC BY-SA, so they need a credit.
- **A recording there is named only for its spelling**, so a person has to hear which word it says.

What others' terms allow, read the same day:

| Source | Can ship? |
| --- | --- |
| CC0 and public domain photos on Commons | Yes, with no credit. The test pictures come from there. |
| Noto Emoji's drawings | Yes. Its README says Apache 2.0 but its license file is the SIL Open Font License, so check which one first. |
| Image Playground | Yes. macOS 27's license says that Apple doesn't claim ownership of the output. It forbids removing what labels a picture as made by AI. |
| Genmoji, or a recording of a Mac's voice | No. The same license forbids publishing either. |
| Pixabay | No. Its terms forbid passing on a picture that is only resized or cropped. |
| Google Images | No. A picture belongs to whoever took it. |
| Forvo | No. It reportedly replaced its Creative Commons license with a stricter one in 2019. Its license page refused my request, so I haven't read it. |

Tried in throwaway collections on Anki 26.09.5, at the 10 minutes a day that a learner starts with, with every card
answered right, and with the preset that `bring-up-writing-cards-early.md` makes:

- **A big set buries the words that a learner types next.** Anki shows new cards in the order they were added. With four
  sets of 20 words, 5 words typed on day 3 first came up on day 40.
- **Placing a set's cards at position 500,000 and up fixes that.** The same 5 words then came up on day 3. Later words
  still get ordinary positions, and Anki's Check Database leaves the high ones alone.
- **One Undo can take back a whole set, if it is added in few steps.** Anki keeps a short history. Adding and placing 16 words
  one at a time pushed out the first step, so they could no longer be merged into it. Anki's `add_notes` adds every word in
  one step, and one Undo then took back 25.
- **How long a set takes to come up can be worked out**: its Reading and Listening cards, divided by the new cards a day
  that aren't Writing. That came within a day of each simulation. The last of 20 words came up on day 9.

## Decisions

### What a set is

- **A set ships inside the add-on**, so it works offline and the app still reaches no other site. The test pictures
  average 48 KB, so 80 words are about 4 MB, beside the add-on's 4.5 MB. *Rejected: downloading a set when it is chosen,
  for so little space.*
- *Rejected: a shared deck to import, because the learner can't review it word by word, its words wouldn't name the
  deck's others, and a learner who made a word first would end up with two note types.*
- **A set is 12 to 20 everyday words**, which take about 6 to 10 days to come up.
- **Each word is kept as the form's inputs, not as a note's fields.** A change to how a field is composed then reaches the
  sets by itself, and “Edit” can open a word in the form. *Rejected: filling in the grammar from the dictionary when a set
  opens, because a newer dictionary would change words I had read.*
- **Nothing records which sets the learner added.** The deck says which words it has. A word unchecked today is checked
  again next time.
- **An added word belongs to the learner.** A later fix to a set changes no deck.

### What goes on the cards

- **Two passes by Claude, and then I read every word.** Claude writes the meanings and examples, and a separate request
  checks them, as in the form. Niqqud, gender and forms come only from Wiktionary.
- **Pictures are CC0 or public domain photos, Noto Emoji's drawings, or ones I make**, in Image Playground or as
  plainly as a swatch of a color. A set keeps to one style where it can. A picture from Image Playground keeps its
  metadata, which labels it as made by AI.
- **Recordings are only CC0 ones from Commons**, and I listen to each. The computer voice reads every other word, and the
  learner can add a recording later. *Rejected: CC BY-SA recordings, because the credit doesn't travel when a learner
  shares their deck.*
- **`credits.md` in each set names the source and license of every file**, as the README of `tests/fixtures/media/` does.

### Reviewing and adding a set

- **The list is `word-sets.md`'s, with a checkbox on each row.** Every word starts checked. A row shows the picture, the
  Hebrew, the English and a play button, so the whole set can be skimmed.
  *Rejected: picture tiles, because words like “Tuesday” have no good picture, and a learner's own sets have none yet.
  Rejected: one word at a time, because 16 words would take 16 decisions.*
- **A row unfolds to show the word's cards**, with the tabs and frames of `card-preview.md`. One row is open at a time.
- **“Edit” opens the word in the “Word” tab**, as a set's word opens there. The learner changes it and adds it from the
  form. Back in the set, it is in the deck. *Rejected: saving the change into the set, because the learner would then have
  a copy of the set to keep.*
- **One button adds every checked word**: “Add 14 words”. `word-sets.md` adds words one at a time because they are
  unfinished and unread. These are neither.
- **Beside the button, the list says what adding will do**: which cards each word makes, how many days the words take to
  come up, and which of the deck's words will change.
- **A word already in the deck has no checkbox, and says so.** It counts as the same word when the spelling matches and the
  niqqud doesn't differ. So a deck with סַפָּר can still get סֵפֶר.
- **Settings decides whether a word gets Writing and Listening cards.** A set has no checkboxes for them.
- **A set's cards wait behind the learner's own new words**, because someone typed those for a reason, such as class
  tomorrow. Only the cards being added are placed. No other card moves.

### Where a newcomer finds them

- **The “Word sets” tab lists the ready-made sets under the learner's own**, each with a few pictures and how many of its
  words are in the deck.
- **Until the first word is added, “New word” offers a set too**: “Or start with a ready-made set, like animals or
  colors.” This is for the person who doesn't know what to type.

## PR 1: Make the first set, animals

- `pnpm word-sets:make animals` reads a list with a word per line, such as “כלב dog”. It picks each entry as a typed set
  does, runs the steps of `fill-in-with-claude.md` and then Claude's check, since many people will learn from these
  cards, and writes the set's file. A word with several matches, or a finding from the check, is printed for me to
  settle.
- A second run keeps every word already in the file, so nothing I corrected is lost or paid for again.
- A word that isn't a verb costs about $0.035 with its check, so five sets cost about $3. The script prints an estimate
  and stops unless given `--yes`. `.claude/settings.json` asks before it runs. **It costs money, so ask me first.**
- The pictures and recordings are added by hand, beside the set's file in `apps/editor/`. A recording from Commons is a WAV,
  so it is converted to MP3, the only kind of recording that `media.py` stores. File names start with
  `hebrew-card-helper-`, so they never meet a learner's own file in Anki's media folder.
- The README says how to make a set. Its “Licenses”, and the license file that a release ships, cover the sets.
- Tests: one reads every checked-in set. Each word has all its required inputs and a picture, each file has a line in
  `credits.md`, and no two words in a set would name each other. Unit tests cover what a second run keeps.

## PR 2: Add many words at once

- A request in `writes.py` takes several words and adds them all or none. Each is checked as an add is today, before the
  first write. It uses `add_notes`, and places the new cards in one step.
- The names for words with the same English are worked out one word at a time, each against the deck as the words before it
  leave it. A word already in the deck then changes once, however many of the set's words it shares English with.
- `AGENTS.md` says that one click may add a whole set, and that its cards are placed behind the other new ones.
- Tests: contract cases for a set, a duplicate in it, and a word that changed in Anki since. In pytest: one Undo takes back 25
  words with the deck they made, nothing is written when one word is refused, and a word added later comes up first. A unit
  test has two of a set's words share English with the same word in the deck.

## PR 3: Review a set and add it

- The sets in the tab, the checkboxes, the unfolding rows, “Edit” and the button. Each file is stored as an attachment is
  now, so the add-on needs no new way to write media.
- The line on how many days a set takes reads the learner's study time. A learner's own sets show the line too.
- When a save fails partway through storing files, nothing is in the deck, and the button can be clicked again.
- Tests: component tests for unchecking a word, a word already in the deck, a homograph of one, and a set whose words change
  one in the deck. A unit test for the number of days. Screenshots, in the `word-sets` spec: the tab, a set, an open row, and
  a set just added.

## PR 4: Offer a set to a newcomer

- The line on “New word”, shown with the help for a first word.
- `/he/get-started/` ends with adding a set or typing about 10 words. `/he/adding-words/` says how to review a set.
  `/he/recordings/` says that some words in a set have no recording, and how to add one.
- `/he/privacy/` says that “Add 14 words” changes the deck too.
- The home page says that ready-made sets exist, since they change the pitch: a newcomer needn't type anything to start.
- Tests: the line shows before a first word and not after. Pictures from `pnpm showcase`.

## PR 5: Add transportation

- The set has מכונית and not אוטו, since each card would have to name the other. A learner can add אוטו as a word of their own.

## PR 6: Add colors

- Most colors are adjectives, so their cards ask for the masculine. The pictures are swatches we make.
- תכלת is a color of its own in Hebrew, so its meaning says “light blue” and כחול's says “blue”.

## PR 7: Add professions

- Each is its masculine, and the back shows the feminine. Where both are spelled the same, as in מורה, the word has the
  Reading hint that the form would give it.

## PR 8: Add numbers

- Wait for `detect-tricky-forms.md`'s “Make a number's feminine the word”. Until then, picking שלוש fills in שלושה.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`. PRs 2 and 3: `pnpm build`, then `just lint && just check && just test`.
- PRs 1 and 5 to 8: I read every word in the list under `pnpm sandbox`, and listen to every recording, before the set
  merges.
- After PR 3, in `just sandbox-anki`: with no words yet, add animals without two of them. Check that the pictures show, that
  one Undo takes back everything, and that a word typed afterward comes up first.
- After PR 4, have someone from the class start from a set, and watch without helping.

## Left out

- **A recording from Commons for any word that a learner types.** It has 3,555 Hebrew words. That could spare a learner many
  trips to Forvo, but it raises the question of credits again, and deserves a plan of its own.
- **Sets for a textbook's lessons**, because a publisher may own its word lists.
- **Verbs**, until a learner asks. Each needs its preposition and its past tense, so a set takes much longer to read.

## Open

- **Open:** whether my friend who speaks Hebrew would read the examples too. Claude's Hebrew can be correct and still sound
  unnatural, and I may not notice.
