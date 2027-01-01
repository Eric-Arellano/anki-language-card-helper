# Simplify the word form

## Context

The form shows nearly every part of a word at once, most of it before the learner has typed anything. Once they pick a
Wiktionary entry, the part of speech still shows as chips, so the learner scrolls past it on every word, and rarely changes it.

This plan makes the form show what needs the learner, and sum up the rest. The grammar already is text, with “Edit” for
its fields. What is left is the part of speech, and what shows before a word is chosen. `tricky-forms-ui.md` has the “Tricky
forms” section, and `detect-tricky-forms.md` finds more kinds of form. No plan waits for another.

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

### The grammar is text until it needs the learner

`card/src/grammar/` has the summary and what needs the learner, and `grammar-fields.svelte.ts` has when the fields open and close.

- **The fields open by themselves when they need the learner, and never close by themselves**, so choosing a missing part
  doesn't take its chips away from under the cursor. Picking another entry starts again. “Done” waits until every required
  part is filled in.
- **A word filled in without an entry keeps its fields open** until “Done”.
- **Each value is under its label.** *Rejected: one line with dots between the parts, because the labels, the values and the dots
  all looked alike. Rejected: a row for each part, because a verb takes six.*

### The part of speech

- **It already starts the grammar's summary. Its chips come first among the fields**, once an entry is picked or for a word opened
  from the deck. Changing it matters for a word such as a country, which the app files as Other.
- **For a word without an entry, the chips stay in the “Word” section**, where the learner chose one. *Rejected: moving them
  to “Grammar” as soon as one is chosen, because the chip would vanish as it is clicked.*

### The order of the form

- **Word, Meanings, Grammar, Tricky forms, Reading hint, Make your cards better.** Tricky forms and the Reading hint each show
  only for a word that needs one.

## PR 1: Move the part of speech into the grammar

- `PartOfSpeechInput.svelte` shows first among the grammar's fields once an entry is picked, or for a word opened from the
  deck. Otherwise it stays in the “Word” section, even after the word is added, so that it doesn't move while the learner
  works.
- A saved word with no part of speech, or with one that no chip offers, already opens the fields, because it is a required
  part. One that Wiktionary gives differently has to open them too, so `grammarNeeds` compares it, as it does a gender.
- `grammar-fields.svelte.ts` lists the inputs that a link from the save bar opens the fields for. The part of speech joins them
  once its chips are there.
- Tests: component tests for a picked entry, a word without one, and an old saved word. They replace those in
  `CardEditor.parts-of-speech.test.ts` that look for the chips under a picked entry. Screenshots of `word` and `grammar`.

## PR 2: Show only the word until the learner chooses one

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

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job. `pnpm site` too, at a phone's width.
- After PR 2, in `pnpm sandbox`: type a word slowly, letter by letter, and check that the input stays where it is. Then add a
  word that Wiktionary lacks, with the keyboard alone. Do both at 390 pixels wide too.
- After PR 2, use it for my next lesson. If I click “Edit” on more than about 1 word in 5, look at what for, and whether the
  summary or the fields should have shown it.
