# Simplify the word form

**Order**: PRs 1 to 3 in sequence. PR 4 can land at any time.

## Context

The form shows every part of a word at once, most of it before the learner has typed anything. Once they pick a
Wiktionary entry, it shows each thing that the entry filled in as a field to edit. So the learner scrolls past the part of
speech and the grammar on every word, and rarely changes either.

This plan makes the form show what needs the learner, and sum up the rest. It covers the part of speech, the grammar, what
shows before a word is chosen, and Comments. `detect-tricky-forms.md` has the “Tricky forms” section, in its PR “Offer tricky forms
in one place”. Neither plan waits for the other.

[A mockup](https://claude.ai/artifact/7dT3p8oqb8cG2pWEWs2gtR) shows the form as it will be, with this plan and those for tricky
forms and for “Fill in the rest with Claude” done. Only my Claude account can open it. Where it differs from a plan, the plan
wins.

### What was established

Measured on 2026-12-31, on my deck's 115 words (read-only), the local index and the 5,000 most frequent spellings in film
subtitles:

- **I rarely change the grammar.** 105 of my words match an entry by niqqud and part of speech, and 88 of those keep all
  the grammar that Wiktionary gives. Gender, “Only plural”, binyan and root are the same on every one.
- **The app can ask about 5 of the other 17**, such as ציפור, because Wiktionary lists several forms. The other 12 took me to
  notice: 5 forms that Wiktionary lacks, such as the plural of סירה; 4 words whose feminine I removed, such as אבא; 2 whose
  niqqud I changed; and להגיד, whose past I replaced with אמר.
- **94% of common words would leave nothing to ask**: 1,691 of 1,798 nouns, verbs and adjectives have every required part, and
  one value for each form.
- **Wiktionary lists no plural for about 1 in 3 of those nouns.** Most have none, such as אלימות, but some do, such as טיול.
  The app can't tell which.
- **Wiktionary marks nouns that are only plural.** מים, אופניים, שמיים, פנים, משקפיים, מכנסיים and מספריים all are. I needed the
  checkbox only for a word without an entry of its own, אנשים.
- **A blank root or feminine is normal.** Of my words that match an entry, 39 of the 92 nouns, verbs and adjectives have no
  root, and 38 of the 44 masculine nouns have no feminine.
- **Nearly every word has an entry to pick**: 114 of my 115.
- **What Wiktionary finds changes as a word is typed.** Looked up after each letter, 71 of my 115 words go between some
  entries and none at least once. The lookup waits for a pause in typing, so a learner sees fewer of these changes.
- **My 12 comments are all one line, and most are about when to use the word.** 6 name a word to use instead or beside it, such
  as “סטודנט used for university students” on תלמיד, and 2 say how far the word stretches. The others are 2 that explain a
  word's parts, a second spelling, and a word that sounds the same.
- **A comment goes by two names.** The form, Anki and the site call it a comment, but the card says “Note:”, a word that
  `writing-for-learners.md` rules out.

## Decisions

### The form opens when the learner chooses a word

- **Only the “Word” section shows at first**, with the footer that credits Wiktionary. The rest, and the save bar, show once
  the learner picks an entry, opens a word from the deck, or chooses a part of speech for a word of their own.
- **A lookup's answer never opens or closes the form**, so nothing appears and disappears while the learner types. Until they
  choose, the only thing that changes is the list under the word, and nothing is below it to move. *Rejected: showing the
  part of speech and the grammar whenever Wiktionary finds nothing, because that changes as a word is typed.*
- **The headline waits too**, and says “New word” until the form opens. Today the word takes its place at the first letter, and
  pushes the input down while the learner types.
- **Choosing a part of speech is how a learner fills in a word alone**, so the form needs no new button or state for it.
  - Where Wiktionary has entries, the chips wait under them, behind “None of these? Fill in the word yourself”.
  - Where it has none, or the lookup fails, the chips show right away.
  - For a word typed in English, there are no chips, because the card needs the Hebrew. The section already says to type it.
- **The form stays open while it holds anything typed beyond the word.** Typing another word over a picked one drops the
  pick, as today. That closes the form, unless it holds something such as a picture.
- **A word from the deck always shows the whole form**, even an old one with no part of speech.

### The grammar is one line

- **“Grammar” is a line that sums up what is filled in, with “Edit”**, for a new word and a saved one alike:

  > Noun · masculine · plural סְפָרִים
  >
  > Noun · masculine · only plural
  >
  > Noun · feminine · no plural listed
  >
  > Verb · pi'el · root ח־כ־ה · past חִכָּה · present מְחַכֶּה · future יְחַכֶּה

- **The line names a blank that most words of its kind fill**: a noun's plural, a verb's or an adjective's forms, and the
  niqqud. That is how I would notice what the app can't ask about. It never names a blank root or feminine.
- **When Wiktionary lists several forms, the form asks under the line**, as it already asks which infinitive to use:

  > Noun · feminine · no plural chosen
  >
  > Wiktionary has two plurals for כָּנָף. Choose one: כְּנָפוֹת · כְּנָפַיִם

  The choices stay once one is chosen, so the learner can change it, and the word can be added without choosing. A learner who
  wants neither clicks “Edit”. While the fields are open, the choices show beside their field instead, as today. *Rejected:
  opening the fields, because the plural is below the part of speech, the gender and “Only plural”, and nothing says why they
  opened.*
- **“Edit” opens today's fields, and “Done” closes them.** “Done” waits until every required part is filled in.
- **The fields open by themselves when they need the learner**:
  - a required part is blank, unless what is missing is an infinitive, which the learner chooses under the word;
  - Wiktionary differs from what a saved word holds;
  - the learner is filling in a word without an entry;
  - the letters with niqqud don't match the word's.
- **The fields never close by themselves**, so choosing a missing gender doesn't take its chips away from under the cursor.
  Picking another entry starts again.
- **“Only plural” stays among the fields**, since only a word without an entry needs it.
- *Rejected: no grammar at all until something is needed, because nothing would show a missing plural or an unwanted
  feminine before the card does. Rejected: the line in the blue “Filled in from Wiktionary” box, because a saved word has no
  such box. Rejected: open fields without the blank ones, because a verb fills nearly all of its fields.*

### The part of speech

- **It starts the grammar's line, and its chips come first among the fields**, once an entry is picked or for a word opened
  from the deck. Changing it matters for a word such as a country, which the app files as Other.
- **For a word without an entry, the chips stay in the “Word” section**, where the learner chose one. *Rejected: moving them
  to “Grammar” as soon as one is chosen, because the chip would vanish as it is clicked.*

### Comments

- **Comments stays in “Make your cards better”, with a row of its own from the start**, like Examples. Today it waits behind
  a button in the “More” row, which has nothing else once `detect-tricky-forms.md` removes the button for blank boxes.
- **The row starts as buttons, and the field shows once it holds text or the learner clicks to write**, since most words have
  no comment:

  > Comments · “Write with Claude ~$0.01” · “+ Write your own”

  `fill-in-with-claude.md` adds Claude's button. Until then, and for a learner without Claude, the other button says what it
  adds, as it does today: “+ Add a comment to show with the answer”.
- **It is called a comment everywhere**, so the card says “Comment:” in place of “Note:”. *Rejected: “Tip”, because a comment is
  more like a note on how the word is used. Rejected: “Usage”, because it doesn't fit 4 of my 12.*
- **The help shows the most common use**, which word to choose: “סטודנט is for university students” for תלמיד. Today's example
  is a homophone, which is a word to look up, and only 1 of my 12.

### The order of the form

- **Word, Meanings, Grammar, Tricky forms, Reading hint, Make your cards better.** Tricky forms and the Reading hint each show
  only for a word that needs one.

## PR 1: Show the grammar as one line

- A pure function in `packages/card` turns the inputs into the line's parts. Another says whether the grammar needs the
  learner, from the inputs and the choices that the pick offers.
- Whether the fields are open is state with rules of its own, so it gets a `.svelte.ts` module in `grammar/`.
- The question under the line is `WiktionaryHas.svelte` with a `lead`, as in `InfinitiveChoices.svelte`, for each optional part
  with two or more choices. A required part with several, such as a gender, is blank, so the fields open and show its choices.
- **A link from the save bar has to open the fields first.** Claude's check can find a problem with the gender or the binyan,
  and `InputLink.svelte` finds its input by id. It does nothing when the input isn't there.
- “Edit” is “Edit grammar” to a screen reader, because each of the deck's words has an “Edit” too.
- The part of speech starts the line, but its chips stay where they are until PR 2.
- The box for an irregular plural stays in view under the line, if `detect-tricky-forms.md` hasn't replaced it yet. A hint
  that only “Edit” shows would never be seen.
- `writing-for-learners.md` gains the rule: what Wiktionary filled in shows as one line, and opens when it needs the
  learner.
- The site: `/he/adding-words/` says to read the line, and to click “Edit” to change something. Take `guide-grammar` again with
  `/refresh-showcase`.
- Tests:
  - Unit tests of the line: ספר, מים, חתול with its feminine, חיכה, an adjective, an adverb, and a noun with no plural, such as
    בהלה.
  - Unit tests of what needs the learner: כנף with two plurals, which asks and opens nothing, אמר with two infinitives, a
    missing binyan, letters that differ, and a saved word that Wiktionary differs from.
  - In the module: the fields stay open once the learner answers, “Done” closes them, and another pick starts again.
  - Component tests: “Edit” shows the fields, a link from Claude's check opens them, and choosing a plural under the line
    fills it in.
  - Screenshots of `grammar`: the line for a noun and for a verb, and the question for כנף. The specs of the fields click
    “Edit” first where nothing opens them.

## PR 2: Move the part of speech into the grammar

- `PartOfSpeechInput.svelte` shows first among the grammar's fields once an entry is picked, or for a word opened from the
  deck. Otherwise it stays in the “Word” section, even after the word is added, so that it doesn't move while the learner
  works.
- A saved word with no part of speech, or with one that no chip offers, opens the fields, because it is a required part.
- Tests: component tests for a picked entry, a word without one, and an old saved word. They replace those in
  `CardEditor.parts-of-speech.test.ts` that look for the chips under a picked entry. Screenshots of `word` and `grammar`.

## PR 3: Show only the word until the learner chooses one

- Whether the form is open is worked out from the draft, so nothing records it, and a word restored after Anki restarts
  opens as it was. `changedBeyondWord` already says whether the draft holds more than its word, and a part of speech counts.
- “Grammar” shows once the word has a part of speech, or is in the deck. Undoing a pick can leave the form open with neither.
- The chips go behind “None of these? Fill in the word yourself” where Wiktionary has entries.
- `Header.svelte` shows the word once the form is open, rather than once anything is typed.
- **A file dropped on the page would open in place of it.** The image and audio boxes stop that today, and they won't be there
  yet. So the page refuses the drop, as `refuseDragInSettings` does in Settings.
- The site: `/he/adding-words/` says to click “None of these? Fill in the word yourself” when no entry is the right word.
- Tests:
  - Component tests: typing a word opens nothing and leaves the headline alone, whether or not Wiktionary has it. Picking an
    entry opens the form, and so does choosing a part of speech. Typing another word closes it, but not once it holds a
    picture. A dropped file is refused.
  - The helpers that fill in a word by hand, in `testing/editor-page.ts` and `e2e/lib/editor.ts`, choose the part of speech
    first.
  - Screenshots: `page/empty`, and `word` for the chips under the entries and for a word without any.

## PR 4: Give Comments a row of its own

- `CommentsRow.svelte` always shows once the word has a part of speech, with its button until the field shows. The “More” row goes
  once nothing is left in it, so whichever lands second, this PR or the one that removes the button for blank boxes, removes the
  row.
- The row takes Claude's button the way `ExamplesRow.svelte` does, so adding it later moves nothing.
- The three backs that say “Note:” say “Comment:”, with a new recorded version of each. `detect-tricky-forms.md` changes
  templates too, so whichever lands second takes its versions from the other.
- `field-help.ts` gets the new example, and so does “See a comment with the answer” in `better-cards.mdx`.
- Tests: `CardEditor.comments.test.ts` opens the field from the row. Screenshots of `comments` and `better-cards`, and of one card's
  back with a comment.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job. `pnpm site` too, at a phone's width.
- PR 4 changes the add-on's templates, so also `pnpm build`, then `just lint && just check && just test`. In
  `just sandbox-anki`, check that a card made before the update says “Comment:”.
- After PR 1, in `pnpm sandbox`: pick ספר, חיכה, מים and כנף, and check that none opens the fields, and that only כנף asks for
  a plural.
- After PR 3, in `pnpm sandbox`: type a word slowly, letter by letter, and check that the input stays where it is. Then add a
  word that Wiktionary lacks, with the keyboard alone. Do both at 390 pixels wide too.
- After PR 3, use it for my next lesson. If I click “Edit” on more than about 1 word in 5, look at what for, and whether the
  line or the fields should have shown it.
