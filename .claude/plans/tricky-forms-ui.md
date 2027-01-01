# Fill in tricky forms by default, each as one line

**Order**: PRs in sequence. `detect-tricky-forms.md` finds more kinds of form, and neither plan waits for the other.

## Context

The app finds a word's tricky form, such as “good tables” for שולחנות טובים, and today offers a card for it with a checkbox that
starts unchecked. Once Anki has the card, the checkbox goes away, and nothing in the app turns the card off.

I want the app and Claude to do as much as they can, so that I only do the final review. `fill-in-with-claude.md` and
`word-sets.md` go the same way. So the app makes the card by itself, and I turn off the few that I don't want.

[A prototype](https://claude.ai/artifact/AafrGb6jQEbxPXi62xKPKm) has a working form and save bar for each situation below.
Only my Claude account can open it. Where it differs from this plan, the plan wins.

### What was established

- **I kept every form that the app found**, in my deck's 115 words on 2026-12-31. The rule for plurals finds 17 of my 19 tricky
  forms. The only 4 suggestions I left were compounds of בית, which the app no longer offers once the deck has בית.
- **About 1 in 6 common nouns has an irregular plural**, so a noun gets about 5% more cards on average.
- **A checkbox for a card in Anki was noisy.** PR #574 tried it, closed without merging. Each time I opened a saved word, it showed
  the reason, the Hebrew and the English above fields that held the same Hebrew and English.

## Decisions

### The app fills the form in

- **Each form that the app finds is filled in and gets a card**, as Writing and Listening do. *Rejected: a checkbox or an “Add”
  button, because I nearly always want the card, and a learner who skips the section never gets it. Rejected: making the
  card but starting it off, because it is easy to miss that one is waiting.*
- **The text is the app's while it reads exactly as the app would write it**, as with the Reading hint. It then follows the
  meanings and the grammar, and goes away with the plural it came from. Anything the learner wrote stays, without the reason.
- **A word already in the deck gets its form filled in too**, when it opens. The save bar says “Will change: tricky form
  שֻׁלְחָנוֹת טוֹבִים”, and nothing changes in Anki until the learner saves. *Rejected: blocking the save until the learner chooses, as a
  missing Reading hint does, because the app already knows what to write. Rejected: an “Add” button, because it is easy to miss.*
- **What the app filled in isn't the learner's edit.** Leaving a word that was only opened asks nothing, and Anki's restart
  brings nothing back. `draft.ts` already treats a recording that the app found this way.

### One line for each form

- **A form shows as one line**, with its reason above it until Anki has the form. The grammar has a label over each value instead,
  but a form has only its English and its Hebrew, which need no labels:

  > Tricky forms  “Turn off” “Edit”
  >
  > שֻׁלְחָנוֹת ends in ־ות, like most feminine plurals, but the word is masculine.
  >
  > good tables · שֻׁלְחָנוֹת טוֹבִים

- **The reason is small gray text right under the title**, because it says why the section is there. *Rejected: under the line,
  because it then crowds the line and the image box.*
- **“Edit” shows the English, the Hebrew and the images in place of the line, and “Done” closes them.** So no text shows twice.
- **With one form, its buttons are beside the section's title**, where the grammar has its own. With two, each form has its reason
  above its own line, and its buttons beside the reason, or beside the line once the reason is gone.
- **The box to paste, drop or search for an image shows beside the line until the form has one**, and drops below it where the two
  don't fit, as on a phone. Finding pictures is the learner's part, and the box asks for one without a click. After that, the line
  shows the picture, and the box to add another is behind “Edit”. A card that is off shows no box. *Rejected: the box below the
  line, because the section was crowded while its right half was empty. Rejected: “Add an image: paste one, choose a file, or
  search for tables” in place of the box, because it asks less clearly, and is a second kind of image input to keep. Rejected: an
  “+ Image” button that opens the box, because it costs a click, and is easier to skip.*

### Turning a card off

- **“Turn off” is on the line, and beside “Done”.** The line then goes gray, says “card is off”, and has only “Turn on”.
  *Rejected: only behind “Edit”, because a learner who doesn't want the card would have to look for it. Rejected: a checkbox on
  the line, because “Turn off” says what it does.*
- **“Change” in the save bar lists the form too**, with Writing and Listening, because the review is the learner's last check. The
  two always match.
- **The save bar names a form by its Hebrew**: “Reading, Writing, Listening, and שֻׁלְחָנוֹת טוֹבִים”. “Change” says “Tricky form:
  שֻׁלְחָנוֹת טוֹבִים”. “Tricky form 1” is Anki's name, and doesn't say which form it is.
- **A card that is off is suspended**, so it keeps its progress. The word keeps the form, so the app knows not to add it again.
  *Rejected: deleting the card and emptying its fields, because the progress is lost, and the app would fill the form in again.*
- **Turning a card off keeps any edit, but puts back a part that the learner left blank**, from Anki, or else as the app writes it.
  So a learner who empties the fields of a card they don't want only has to click “Turn off”, and the line shows what came back.
  “Turn on” then brings back a whole card. If the learner left out both the English and the images, both come back. *Rejected:
  taking blank fields to mean off, because a learner may only be halfway through an edit. Rejected: saving the blank, because Anki's
  “Empty Cards” would delete the card with its progress, and the app would fill the form in again.*
- **“Turn off” waits for Anki only where Anki may have the card.** Until Anki says which cards the word has, the line has no
  “Turn off” or “Turn on”. A form that Anki doesn't have yet needs no answer.
- **Settings has one switch, “Tricky forms”**, for both of the note type's places and every kind of form. While it is off, the app
  fills in none, for old words too, and the section shows only for a word that already has a form.

### A missing part blocks the save

- **A form that is on needs its Hebrew, and its English or an image.** Until then, its fields are open, “Done” is grayed out, and the
  save bar says “Still needed: English for אִמָּהוֹת”. *Rejected: a warning alone, because it is too easy to miss.*
- **“Turn off” is the way to go on without it**, and the form says so: “Write the English for אִמָּהוֹת, or add an image. If you
  don't want this card, click “Turn off”.” With both fields blank, it starts “Write the English and the Hebrew for this card.”
- **A plural that Wiktionary lists several of blocks the word until the learner chooses.** The save bar says “Still needed: plural”. For
  כנף, only כְּנָפַיִם makes a tricky form, so a learner who missed the question would miss the card. This holds for each form that the
  grammar's line asks about, so that the same question never works two ways.
- **“Neither” is a choice beside the plurals**, which leaves the plural blank. With three or more, it says “None of these”. Typing another
  plural after “Edit” answers the question too. *Rejected: leaving the question unanswered to mean neither, because nothing tells that
  from a learner who didn't see it.*
- **A form in Anki blocks too**, once the learner clears its English. Anki would otherwise make no card for it.
- **A form that Anki holds without its English counts as off.** Anki made no card for it, so there is none to suspend, and nothing
  else has to record the choice. “Turn on” opens the fields, and the save waits for the English again.

### The section

- **It comes right after “Grammar”**, and shows only when the word has a form. *Rejected: in “Make your cards better”, because
  it is far from the plural.*
- **No button opens blank boxes.** A form that the app misses can be its own word, which gives it Reading and Listening
  cards too. Examples are ברוכה הבאה, אשתי and קח. *Rejected: a list of the word's forms to choose from, because a beginner would
  have to know which ones are tricky. Rejected: the button for phrases alone, because it is for very few words.*
- **A word has at most two forms**, since the note type has room for two. A plural comes before a feminine.

## PR 1: Ask for a plural before adding a word

- `draftBlocker` adds each form that `formsToChoose` still asks about and that is blank, named as the question names it. It asks only
  while an entry is picked, so opening a word from the deck never blocks it.
- `EntryPick` records the forms that the learner answered “Neither” for. Anki restarting then keeps the answer, and another pick
  asks again.
- `FormChoices.svelte` gains “Neither”, and so do the choices beside the field while the fields are open. The line says “no plural”
  after it, rather than “no plural chosen”.
- “Still needed: plural” links to the question, or to the field while the fields are open.
- Tests:
  - In `draft-blocker.test.ts`: כנף needs its plural until one is chosen, typed, or answered with “Neither”. A word with no plural
    listed needs nothing.
  - One component test that “Neither” lets the word be added. A screenshot of `grammar` for the question with “Neither”.

## PR 2: Show a tricky form as one line

- `TrickyForms.svelte` shows the line for a form in Anki, and for a new one that the learner checked. An unchecked offer stays as it
  is today. Checking one opens its fields, and “Done” closes them.
- Which fields are open is state with rules, so it goes in `tricky-forms.svelte.ts`. The fields never close by themselves, and they
  open when Claude's check links to one.
- The image box is `ImagesInput.svelte` as it is, and needs no state of its own, since it shows while the fields are open or the form
  has no image. It sits beside the line by wrapping, so a phone needs no rule of its own.
- A paste goes to the form's images after a click on its line or its box, as after a click in its fields today.
- Tests:
  - In `tricky-forms.svelte.test.ts`: “Edit” and “Done”, and the fields staying open while the learner empties them.
  - One component test that an image pasted beside a line goes to that form, and that the box then goes. Screenshots of
    `tricky-forms`: a line with and without an image, a line without one at a phone's width, and two forms. The
    specs of the fields click “Edit” first.

## PR 3: Turn a tricky form's card off and on

- `OPTIONAL_CARD_TYPES` gains both tricky forms, here and in `card_types.py`. `card-choice.svelte.ts` then suspends them and
  brings them back with no rule of its own.
- `tricky-forms.svelte.ts` reads and changes the choice there, so the line and “Change” can't differ.
- `save-messages.ts` names a card by its form's Hebrew, for “You study”, “Will change”, and the review.
- Settings shows the two as one checkbox, “Tricky forms”. The add-on turns both types with one request, so that “Also turn off 19
  Tricky form cards already in your deck” is one Undo. While the switch is off, the app offers no form.
- The site: “Practice an irregular form” in `better-cards.mdx` says how to turn a card off, and `study-settings.mdx` has the
  new switch.
- Tests:
  - In `tricky-forms.svelte.test.ts`: a form is on or off as its card is, “Turn off” waits for Anki's answer only for a form
    in Anki, an edit stays when its card goes off, and a part left blank comes back from Anki. These replace the
    test that a form in Anki has no checkbox.
  - In `card-choice.svelte.test.ts`: “Change” offers a tricky form.
  - In `test_card_types.py`: one request turns both types, as one Undo. In `test_writes.py`: a save suspends a tricky form's card.
  - One component test, from “Turn off” to the save. Screenshots of a line that is off, of “Change”, and of Settings.

## PR 4: Fill in a new word's tricky forms

- `tricky-forms.svelte.ts` writes each form into a free place, and rewrites or removes it while the text is still the app's, as
  `reading-hint.svelte.ts` does. The checkbox goes. A form left blank goes away with its plural too, since the
  learner wrote nothing in it.
- `draftBlocker` adds what a form is missing, and the save bar links to the field. It also waits for the search that tells
  whether the deck has a compound's first word, as it waits for the Reading hint.
- `draft.ts` leaves out the app's own text when it compares drafts, as `withoutFoundAudio` does for a recording.
- “Offer” no longer fits, so `TrickyFormOffer` and `trickyFormOffers` are renamed for a form that was found.
- **For now, a feminine's irregular plural blocks the save until the learner writes its English**, as אִמָּהוֹת does for אב.
  “Find a feminine that sounds different” in `detect-tricky-forms.md` writes it, so land that first if it is ready.
- `writing-for-learners.md` gains the rule: the card helper fills in what it can, and the learner reviews it. What it can't
  fill in blocks the save, and the message says how to go on without it.
- The site: “Practice an irregular form” says that the card helper makes the card. Take `extras-tricky-form` again with
  `/refresh-showcase`.
- Tests:
  - In `tricky-forms.svelte.test.ts`: a form follows the meaning and the plural until the learner edits it, goes away with its
    plural even when left blank, gets the app's text back when its card goes off blank, and isn't filled in while Settings has it
    off. These replace the tests of checking and unchecking an offer.
  - In `draft-blocker.test.ts`: missing English, missing Hebrew, an image in place of the English, and a form that is off.
  - In `draft.test.ts`: the app's text isn't a change, and an edit to it is.
  - One component test that a new word is saved with its form. Screenshots of a new word's line, and of a form without English.

## PR 5: Fill in a word already in the deck

- The same rules run when a word opens, for each place that the word has free.
- A form held without its English counts as off.
- “Will change” names the form once, rather than each of its fields.
- Tests:
  - In `tricky-forms.svelte.test.ts`: an old word gets its form, one that is off gets no second one, and one held without its
    English is off.
  - Component tests: opening an old word and leaving it asks nothing, and saving it adds the card. A screenshot of an old word
    with a form found since.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job. PR 3 also changes the add-on, so `pnpm build`, then
  `just lint && just check && just test`.
- After PR 4, in `pnpm sandbox`: add שולחן without touching its form, then אב with and without the English for אִמָּהוֹת. For כנף, choose
  each plural in turn, then “Neither”. Empty the fields of שולחן's form, and check that the word
  waits until “Turn off”, which brings the text back.
- After PR 5, in `just sandbox-anki`: add a word with Settings' switch off, turn it on, and open the word. Save the word with its card
  off, and check that it opens with “card is off”.
- On my next lesson, count the cards I turn off. If it is more than about 1 in 5, look at which kind of form they are.

## Left out

- **Having Claude write the English that the app can't.** If `detect-tricky-forms.md` still leaves many forms without it,
  `fill-in-with-claude.md` can add it as a step.
- **Showing which old words have a form waiting**, which `list-words-to-improve.md` covers.
