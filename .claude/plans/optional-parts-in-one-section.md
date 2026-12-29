# Put a word's optional parts in one section

## Context

My partner found the word form a lot to face. Variants and comments now wait behind buttons, and
`tell-same-english-words-apart.md` removes the Writing hint. What is left below “Grammar” is still long: Media takes two
or three lines for each empty box, and “Hints and examples” shows a box and its help for hints and examples that a word
may never get.

This plan makes everything optional one section, “Make your cards better”, with a row for each part. A row is short
until it is used, and then grows where it is. The Reading hint isn't optional for a word that needs one, so it gets a
section of its own, above.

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

- **Each part has a button of its own**: the meanings, the Reading hint and the examples. A learner can take one without
  the other, and a click fills only the part it sits beside.
  - *Rejected: one button that fills in everything, because the examples would be written before the learner chose the
    meanings, and could show one they then uncheck. Rejected: one button for the hint and the examples, because it would
    fill two places on the page.*
- **A button shows only while Claude has something to write there.** The hint's shows while the hint is flagged and
  blank, since Claude would invent one otherwise. The examples' shows while every example is blank.
  *Rejected: having Claude write another example or replace its own, because it already writes one for each meaning.*
- **“Improve with Claude” and “Check and add” stay as they are.**

### The Reading hint

- **It gets a section after “Grammar”, only for a word that needs one.** That is above the line that says what the word
  needs, but after the meanings, so the hardest thing to write doesn't come first.
  *Rejected: in “Word”, beside the spelling, because it would come before the meanings.*
- **It opens itself when it is flagged**, by the rules in `hints-and-examples-without-claude.md`. It also shows once it
  holds text, even one typed in Anki. A blank one that nobody typed in goes away with its flag.
- **No button offers it for any other word.** *Rejected: “+ Add a hint to the Hebrew” beside the other buttons, because my
  deck never needed it. Three of my 30 hints weren't flagged, on כלב, אישה and לכתוב, and none tells apart a word that a
  learner would meet.*
- **A verb's past for “she” counts as another reading**, so the app finds שאלה, “question”, which is also “she asked”.
  Without the button, a word the app misses can't get a hint here, so it should miss few. Wiktionary has the form with
  its niqqud, and only our index drops it. Counting it takes the words that need a hint from 1,580 to 1,681 of
  Wiktionary's 9,666 everyday nouns, adjectives and adverbs, such as אהבה, עזרה and כתבה. In my deck it adds two, שאלה
  and ילדה.
  *Rejected: every form of a verb, because that adds over 500, and mostly forms that nobody would read there: רכבת,
  “train”, as “you rode”, or גמד, “dwarf”, as an order to play something down.*

### Order

- **The Writing hint goes first.** This plan starts after “Remove the Writing hint” in
  `tell-same-english-words-apart.md`, so no code is written to hide a field that is about to go. PR 1 and PR 3
  don't touch the Writing hint, so they can land before that.

## PR 1: Make an empty image or recording box one line

- Images and Audio become rows inside “Media”, from one row component in `components/ui/` that PR 5 uses too.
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

## PR 2: Ask Claude for the hint and the examples apart

- `suggest.ts` splits into two requests, each with its own prompt, answer schema and guards. Only the hint's looks up
  the other readings, and only the examples' sends the word's forms.
- Each button sits beside its field's label, inside “Hints and examples” for now. Both say “Write with Claude”, so a
  screen reader hears which field each one is for.
- Only the examples wait for a verb's prepositions, since they show each one. The hint doesn't need them.
- Each request keeps its own progress, failure and “You made changes while Claude was answering”, and both can run at
  once. A button that goes away when its answer lands passes the focus to what it filled in, if it had the focus.
- `pnpm eval suggest` becomes one eval for each. `suggest-sefer.json` becomes two recorded replies, and the
  `claude-suggest-sefer` scenario queues both. **Both cost money, so ask me first.**
- `/he/claude/` names “Suggest with Claude”, and says how many clicks most words take. Count again: a word that needs a
  hint now takes one more. Measure `CLAUDE_CALL_COST` again from the evals.
- Tests: each button alone, both at once, one failing while the other lands, and a verb without its prepositions.

## PR 3: Notice when a word is also a verb's past for “she”

- The index keeps each verb's past for “she”, pointed, as it keeps the presents. `source.ts` takes it from the
  conjugation table, whose tags are “feminine”, “past”, “singular” and “third-person”.
- `INDEX_SCHEMA_VERSION` goes up by one, in `build.ts` and in the add-on's `dictionary.py`. The dictionary file doesn't
  change, so there is nothing to download or upload again.
- `readingSpelledAs` in `packages/dictionary/src/readings.ts` counts that form, unless everyday spelling writes it with
  another letter. As well as the checks a present gets, it leaves out a verb whose title has a letter that its own
  pointed past lacks: בִּהֵל is titled ביהל, so בִּהֲלָה is ביהלה and not בהלה.
- `OtherReadings.svelte` says whose past it is: “שָׁאֲלָה, the past tense of “to ask” for “she””. Claude reads the same
  list when it writes a hint.
- The audio box uses the same readings, so it also warns that a recording of שאלה may say שָׁאֲלָה.
- Tests, on real lines from the dictionary: שאלה, ילדה, בהלה for the letter, צרה, whose two readings share their niqqud,
  and a word that means the same as the verb. The Python test that both sides agree on the index still passes.

## PR 4: Give the Reading hint a section, only when the word needs one

- `homographsOf`'s answer opens the section in amber. Without a flag or text, `waitingFields` in `CardEditor.svelte`
  holds the field back.
- The other readings show above the box, since they are why it opened.
- While a search runs again, the last answer holds, so typing never makes the section come and go.
- In `FIELD_GROUPS`, “Hints and examples” becomes “Reading hint” and “Examples”.
- `writing-for-learners.md` says that a field most words leave blank waits behind a button. The Reading hint becomes the
  exception, because the app knows which words need one.
- `/he/better-cards/` says when the section opens. Its picture is of ספר, which opens it.
- Tests: flagged, not flagged, a flag that goes away, one that goes after the learner typed, text from Claude, and
  a held word with a hint that isn't flagged. The screenshots of `hints-and-examples` split in two.

## PR 5: Make the optional parts one section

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
- PR 2, 3 and 4 change the scenarios, the index or the note type's groups, so also `pnpm build`, then
  `just lint && just check && just test`.
- Each PR that changes the site: `pnpm site`, at a phone's width too.
- After PR 1, in `pnpm sandbox`, paste an image copied from an AI's page, drop one from the desktop, and drop two
  recordings on a verb.
- After PR 5, in `pnpm sandbox no-claude-key`: כלב shows no hint and no example box, ספר opens the hint in amber, and
  Cmd+Enter twice adds either one.
- After PR 5, in `pnpm sandbox new-learner`, watch someone who has never seen the card helper add a word with a picture,
  without my help. If they miss the images or the examples, the rows are too quiet.
