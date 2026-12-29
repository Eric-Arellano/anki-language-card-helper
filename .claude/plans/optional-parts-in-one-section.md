# Put a word's optional parts in one section

## Context

My partner found the word form a lot to face. Variants and comments now wait behind buttons, and
`tell-same-english-words-apart.md` removes the Writing hint. What is left below “Grammar” is still long: Media takes two
or three lines for each empty box, and “Hints and examples” shows a box and its help for hints and examples that a word
may never get.

This plan makes everything optional one section, “Make your cards better”, with a row for each part. A row is short
until it is used, and then grows where it is. The Reading hint isn't optional for a word that needs one, and the
card helper writes it, so it gets a section of its own, above.

It must not cost a learner who makes many cards. Most of those who add examples have Claude write them, so the button
that opens the examples is also the one that fills them in.

### What was established

- **My deck says little about a learner without Claude.** Of my 115 words, 99% have examples, but I have Claude to write
  them. 96% have an image and 95% a recording, which Claude doesn't add.
- **Once the Writing hint is gone, about 3 words in 4 have nothing but examples** in “Hints and examples”.
  `homographsOf` finds another reading for 28 of my words.
- **One section is about half as tall as today's form.** I tried four layouts in a mockup on 2026-12-28, my artifact
  “Word form layouts”. These are its heights below “Grammar” for חתול, in a wide window:

  | Layout | Empty | With an image, a recording and two examples |
  | --- | --- | --- |
  | As it is now | 836 px | 942 px |
  | Examples in the row of buttons | 366 px | 614 px |
  | One section of rows | 392 px | 565 px |
  | A section for examples | 465 px | 614 px |

- **Media shrinks without favoring a site.** With one line for each empty box, it goes from 308 to 225 px empty, and
  from 365 to 220 px filled.

## Decisions

### The section

- **Everything optional is a row of one section**: Images, Audio, Examples, then any variant or comment in use, and last
  the buttons for what isn't. A name stands beside its row, or above it in a narrow window. A verb has a row for each
  recording.
  - *Rejected: examples in the row of buttons at the bottom, because a new section then appears once they are used, and
    nothing on the page says “Examples” until then. Rejected: a section for examples alone, because it is taller and
    gains nothing else.*
- **Images and recordings always show.** They do the most for a card, and an image needs a place to paste.
  *Rejected: hiding the recording because Anki reads the word aloud, because nearly every word would need the click.*
- **An empty Images or Audio row leads with what works for any file**: paste, drop or choose. The searches and Forvo come
  after, as shortcuts. An image can come from anywhere, such as an AI that makes images.
- **The section is “Make your cards better”**, below “Your word needs only the parts above.” That line stays for a new
  word only, so the title can't lean on it by saying “its cards”.

### Examples

- **The examples wait behind buttons until they are used.** With Claude on, the row has “Write with Claude” and “+ Write
  your own”. With Claude off, it has “+ Add an example sentence”. The row opens once it holds text, whoever wrote it,
  and stays open after that, as a variant does.
  - *Rejected: always showing the box, because a learner without Claude leaves most blank. Rejected: opening it when the
    last word had an example, because the form would then change for a reason that nothing on it says. Rejected: hiding
    it only while Claude is off, because the form stays long for everyone else.*

### Claude's buttons

- **The meanings and the examples each have a button of their own.** A learner can take one without the other, and a click
  fills only the part it sits beside. *Rejected: one button that fills in everything, because the examples would be
  written before the learner chose the meanings, and could show one they then uncheck.*
- **The examples' button shows only while every example is blank.**
  *Rejected: having Claude write another example or replace its own, because it already writes one for each meaning.*
- **“Improve with Claude” and “Check and add” stay as they are.**

### The Reading hint

The card helper writes it, by the rules in `draft-the-reading-hint.md`.

- **It gets a section after “Grammar”, only for a word that needs one.** That is above the line that says what the word
  needs, and after the meanings and the part of speech, because the draft follows from them.
  *Rejected: in “Word”, beside the spelling, because the hint would change above what the learner is typing.*
- **The section shows when the word has another reading.** It also shows once it holds text, even text typed in Anki.
- **No button offers it for any other word.** *Rejected: “+ Add a hint to the Hebrew” beside the other buttons, because my
  deck never needed it. Three of my 30 hints weren't flagged, on כלב, אישה and לכתוב, and none tells apart a word that a
  learner would meet.*

### Order

- **The Writing hint goes first.** This plan starts after “Remove the Writing hint” in
  `tell-same-english-words-apart.md`, so no code is written to hide a field that is about to go. PR 1
  doesn't touch the Writing hint, so it can land before that.
- **So does “Stop asking Claude for the hint”** in `draft-the-reading-hint.md`. Claude's button then writes only the
  examples, and there is nothing to split in two.

## PR 1: Make an empty image or recording box one line

- Images and Audio become rows inside “Media”, from one row component in `components/ui/` that PR 4 uses too.
- An empty Images row says “Paste or drop any image”, then has “Choose files”, then “or search for” and the links. An
  empty Audio row says “Paste or drop any MP3”, then has “Choose file”, then “or get one from” Forvo and the link to the
  site's page on recordings. Under it, one line still says what Anki does without a recording.
- An image already added is smaller, with “Add another” beside it.
- What pastes and drops do doesn't change. The whole page still takes them, and the box that will get the file lights up.
  The paste keys still show only while a paste would land there.
- Everything else that the audio box says keeps its place under the row: recordings found in Downloads, a caution about
  another reading, a refusal and an error. The marks for a changed field stay too.
- A variant's images use the same component, so they shrink as well.
- `/he/better-cards/` and `/he/recordings/` quote these labels in their steps and in their pictures' alt text. Run
  `refresh-showcase`.
- Tests: the existing ones for pastes and drops still pass. Screenshots of `media`, with a verb at a phone's width.

## PR 2: Put Claude's button beside the examples

- By now “Suggest with Claude” writes only the examples, so it moves beside their label, inside “Hints and examples” for
  now. It says “Write with Claude”.
- It shows only while every example is blank. When its answer lands it goes away, and passes the focus to the first
  example, if it had the focus.
- `/he/claude/` names “Suggest with Claude”, so it changes too.
- Tests: the button with blank and filled examples, where the focus goes, and a verb without its prepositions. Screenshots
  of `hints-and-examples`.

## PR 3: Give the Reading hint a section, only when the word needs one

- `homographsOf`'s answer opens the section, with the hint already written. Without another reading or text,
  `waitingFields` in `CardEditor.svelte` holds the field back.
- The other readings show above the box, since they are why it opened. They are quiet, as the hint is filled in.
- While a search runs again, the last answer holds, so typing never makes the section come and go.
- In `FIELD_GROUPS`, “Hints and examples” becomes “Reading hint” and “Examples”.
- `writing-for-learners.md` says that a field most words leave blank waits behind a button. The Reading hint becomes the
  exception, because the app knows which words need one.
- `/he/better-cards/` says when the section opens. Its picture is of ספר, which opens it.
- Tests: a word with another reading and one without, a reading that goes away before and after the learner edited the
  hint, and a word from Anki with a hint that it doesn't need. The screenshots of `hints-and-examples` split in two.

## PR 4: Make the optional parts one section

- “Media”, “Examples”, “Unusual variants”, “Comments” and the row of buttons become “Make your cards better”.
- Before there is a part of speech, the section has only Images and Audio, as “Media” does today, because the other
  rows' help and requests depend on it.
- The examples open and stay open as `variantsShown` does for variants. One that Anki holds shows even where the restored
  draft emptied it. The row's header then has Claude's button, until an example has text.
- The line above becomes “Your word needs only the parts above.”
- `writing-for-learners.md` lists examples among the fields that always show. That changes to images and recordings, with
  the reason: the button that opens the examples also fills them in.
- `/he/better-cards/` says “Under “Media”” and “Under “Examples””. Its steps start from the new section, and
  `refresh-showcase` takes the pictures again.
- Tests: the row with Claude on and off, an answer that opens it, a word opened with and without examples, and a restored
  draft. Screenshots of every section, since the page's shape changes.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job.
- PR 3 changes the note type's groups, so also `pnpm build`, then
  `just lint && just check && just test`.
- Each PR that changes the site: `pnpm site`, at a phone's width too.
- After PR 1, in `pnpm sandbox`, paste an image copied from an AI's page, drop one from the desktop, and drop two
  recordings on a verb.
- After PR 4, in `pnpm sandbox no-claude-key`: כלב shows no hint and no example box, ספר shows its hint filled in, and
  Cmd+Enter twice adds either one.
- After PR 4, in `pnpm sandbox new-learner`, watch someone who has never seen the card helper add a word with a picture,
  without my help. If they miss the images or the examples, the rows are too quiet.
