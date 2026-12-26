# A word takes less to add, and Forvo comes first for audio

## Context

I built the editor around how I learn. I use Claude on every word, attach a picture to nearly every
word (111 of my 115), and take a recording from Forvo whenever there is one (110 of 115). So the
editor holds a word back until it has a picture and each of a verb's meanings has a preposition.

Other learners may not use Claude, may not want pictures, or may want a card in a few seconds. They
should be able to skip what they don't want, and the site should tell them what is worth the effort.

Which cards a word makes is its own plan, `choose-cards-per-word.md`.

### What was established

2026-12-26:

- **The site already promises this.** The home page says “Choose a picture, if you like”, and lists a
  preposition as context a card works without. The editor refuses both.
- **Without Claude, a verb's preposition is mostly a guess.** Of Wiktionary's 2,281 verbs, 104 name
  one.
- **Anki already tells None from unchosen.** None writes an empty `no-prep` marker into `Meanings`, and
  an unchosen preposition writes nothing (`packages/card/src/meanings/html.ts`).
- **The other required inputs cost nothing when Wiktionary has the word.** It lacks the niqqud for 127
  of 7,542 nouns and 7 of 2,281 verbs, the gender for 58 nouns, and the binyan for 9 verbs.
- **A card without niqqud is broken today.** In a throwaway collection, a noun with no niqqud and no
  recording made only Reading and Writing cards. Their backs showed no Hebrew answer, beside a play
  button with nothing to say. With `{{Answer}}` as the last fallback, both backs showed it, and the
  change asked for no full sync.
- **The computer voice is worse than I hoped.** Carmit leaves out the ח of חָתוּל, for one. Forvo has
  real people, a variety of voices, and better odds of the right stress.
- **I download from Forvo with a free account.** Forvo refuses automated requests, so its limits, its
  license and what it shows a visitor who isn't signed in are unchecked.

## Decisions

- **Required means the card can't be built without it**: the word, a meaning, the part of speech, a
  noun's gender, and a verb's binyan and its past without niqqud. Everything else is optional, whether
  or not Claude is on. *Rejected: requiring a preposition only while Claude is on, because the same
  screen would have two sets of rules.*
- **The editor says nothing about a missing picture.** The site says why pictures help. *Rejected: a
  line in the review step, because a learner who never adds pictures would read it on every card.
  Rejected: that line only when most of the deck has pictures, because it takes another read of the
  deck and more logic, to catch a slip that is mostly mine.*
- **An unchosen preposition reads “Not sure”**, beside “None”. The card shows no “?” for that meaning,
  as it does for None, and never says “Not sure”. The learner can choose one later. *Rejected:
  requiring a choice, with “Not sure” among them, because it costs a click for each meaning.*
- **“Suggest with Claude” still waits for every preposition**, since each example shows its meaning's
  preposition, and “Improve with Claude” fills them all in one click. This only affects a learner who
  has Claude.
- **A word can go without niqqud**, for slang and loanwords that Wiktionary lacks. The word then has no
  Listening card unless it has a recording. *Rejected: having the computer voice read the word without
  niqqud, because it would guess the vowels.*
- **The Audio box offers Forvo first, and the computer voice as the fallback.** This reverses the
  text-to-speech plan, which led with the computer voice. A recording stays optional.
- **Forvo gets its own page on the site**, `/he/recordings/`, since the learner does that task on
  Forvo's site. The home page doesn't mention recordings, because they don't change its pitch.
- **Encouragement belongs on the site, not in the editor.** `/he/cards/` says what makes a word easier
  to remember.
- *Rejected: a line in the save bar saying that a word is ready and the rest is optional, because the
  stars already say so.*

“Images are optional” and “A verb's preposition is optional” should land before my partner's first
session (`learner-onboarding.md`). He makes a word without Claude, and might choose a verb.

## PR 1: Images are optional

- `stillNeeded` in `packages/card/src/draft.ts` is then only `missingInputs`, so `noImage`, `NeededInput`
  and the image's star, checkbox and save bar link all go.
- A word in progress saved by an older build needs no migration, since `api/draft.ts` already drops it.
- `claude-prepares-word-sets.md` says that a loaded draft “still needs a picture”, and that a word in a set
  may need “a picture or a choice”. Both lose the picture.
- Tests: a word with no picture can be added. The tests and screenshots that expect “Still needed: image”
  change.
- `/refresh-showcase`, since `step-picture.png` shows the star and the checkbox.

## PR 2: A verb's preposition is optional

- `completeVerbMeanings` stops requiring a preposition, and `preposition` leaves `RequiredInput`.
- `PrepositionSelect.svelte` loses its star, and “Choose…” becomes “Not sure”.
- `PrepositionHelp.svelte` says to leave “Not sure” if you don't know. The sentence goes there and not in
  `VERB_MEANING_PREPOSITION_HELP`, which Claude's prompt quotes.
- Two messages ask for a choice today: the one after “Improve with Claude” leaves a meaning without a
  preposition, and `suggestRequestBlocker`'s. Both name “Improve with Claude” as the quick way.
- Claude's check already reads such a meaning as `[not chosen]`, but its prompt says that every meaning has
  a preposition or none. It should say what `[not chosen]` means, and never report one. Running
  `pnpm eval check` costs a dollar or two, so ask first.
- `/he/cards/` says that a learner who doesn't know the preposition can leave it on “Not sure”, and the
  card doesn't ask for it.
- Tests: “Not sure” and None each load back as they were saved, a verb with “Not sure” can be added, and
  an old verb with no prepositions can be saved after another edit.

## PR 3: Niqqud is optional

- `wordPointed` is required only when a verb's past with niqqud is filled in, because `Answer pointed`
  holds the two together and the past would otherwise be lost.
- Without niqqud, `Answer pointed` is blank. Today a noun's would be טוֹב alone.
- The Audio box says what a word without niqqud or a recording misses, in place of “Anki will read the word
  aloud”: “Type the word with niqqud or attach a recording, and Anki will also make a Listening card.”
- The templates change, in Anki first and then with `pnpm snapshot-note-type`:
  - The Reading and Writing backs fall back to `Answer` when `Answer pointed` and `Word pointed` are both
    blank. The Listening back already shows `Answer`.
  - Both backs leave out the play button when there is nothing to say.
  - A variant's back names `Word` when `Word pointed` is blank.
- `packages/anki/src/note-type/README.md` says why.
- Tests: each part of speech composes and loads back without niqqud, and the sandbox's card screenshots
  gain a noun without niqqud.

## PR 4: The Audio box leads with Forvo

- An empty box offers Forvo, “Choose file”, and paste or drop first. Under that, it says what Anki does
  without a recording, with the “Listen” button. For example: “Without a recording, Anki reads the word
  aloud.”
- Each message in `AudioInputs.svelte` is reworded to follow that, a verb's two boxes included.
- Nothing about attaching changes. A download still attaches itself, and several are still choices.
- Tests: the wording for each state of a verb's two boxes, and the media screenshots at a phone's width.

## PR 5: The site says how to get a recording, and what makes a word stick

- `/he/recordings/`, before `/he/voice/` in the sidebar and added to `published-paths.ts`:
  - why a recording is worth it: real people, different voices, and the stress in the right place more
    often than the computer voice;
  - that Forvo needs a free account to download, once "Steps for me" confirms it;
  - the steps: click “Forvo” in the card helper, listen, download one, and come back. The card helper
    attaches it. The page also covers the Mac's question about the Downloads folder, and choosing among
    several downloads;
  - what to do when Forvo lacks the word: nothing, since Anki reads it aloud. It links to `/he/voice/`.
- `/he/voice/` opens by saying that the computer voice is for words without a recording, and its “If a word
  sounds wrong” links to the new page.
- `/he/cards/` gains “Make a word easier to remember”: a picture, a recording, and an example sentence. It
  says what each one does for the learner, and that each is optional. A picture ties חתול to a cat, rather
  than to the English word “cat”. In my old Spanish deck, the cards that asked with a picture alone
  failed least (`spanish-addon.md`).
- `/he/privacy/` links to the new page where it mentions Forvo.

## Verification

- `pnpm lint && pnpm check && pnpm test` for every PR, and the screenshot specs for the sections it
  touches. The template change also needs `pnpm build`, then `just lint && just check && just test`.
- In `pnpm sandbox no-claude-key`, add a noun, a verb and a word that Wiktionary lacks, filling in only what
  is starred. Look at each card's front and back.
- `pnpm site` at a phone's width for each page that changes, and `pnpm site:check-external-links`.

## Steps for me

- Before "The site says how to get a recording", open a word on Forvo in a private window. Note what
  “Download” asks for, then what signing up asks for, whether downloads have a limit, and what the license
  says about sharing a deck with recordings in it.
- For "Niqqud is optional", edit the templates in my Anki.
