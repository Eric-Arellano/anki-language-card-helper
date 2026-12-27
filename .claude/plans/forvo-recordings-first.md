# Forvo comes first for audio

## Context

I take a recording from Forvo whenever there is one, for 110 of my 115 words. The editor still leads with
the computer voice, and the site never says how to get a recording or why one is worth it.

A word needs only what its card can't be built without. A picture, a recording, niqqud and a verb's
prepositions are all optional, so the site should tell learners which of them are worth the effort.

### What was established

2026-12-26:

- **The computer voice is worse than I hoped.** Carmit leaves out the ח of חָתוּל, for one. Forvo has
  real people, a variety of voices, and better odds of the right stress.
- **I download from Forvo with a free account.** Forvo refuses automated requests, so its limits, its
  license and what it shows a visitor who isn't signed in are unchecked.

## Decisions

- **The Audio box offers Forvo first, and the computer voice as the fallback.** This reverses the
  text-to-speech plan, which led with the computer voice. A recording stays optional.
- **A word with neither niqqud nor a recording has no Listening card**, and the Audio box says so. The
  computer voice never reads a word without niqqud, because it would guess the vowels.
- **The editor says nothing about a missing picture.** The site says why pictures help. *Rejected: a
  line in the review step, because a learner who never adds pictures would read it on every card.
  Rejected: that line only when most of the deck has pictures, because it takes another read of the
  deck and more logic, to catch a slip that is mostly mine.*
- **Forvo gets its own page on the site**, `/he/recordings/`, since the learner does that task on
  Forvo's site. The home page doesn't mention recordings, because they don't change its pitch.
- **Encouragement belongs on the site, not in the editor.** `/he/cards/` says what makes a word easier
  to remember.

## PR 1: The Audio box leads with Forvo

- An empty box offers Forvo, “Choose file”, and paste or drop first. Under that, it says what Anki does
  without a recording, with the “Listen” button. For example: “Without a recording, Anki reads the word
  aloud.”
- Each message in `AudioInputs.svelte` is reworded to follow that, a verb's two boxes included.
- A word without niqqud keeps its own message, since Anki has nothing to read aloud: typing the niqqud or
  attaching a recording also makes a Listening card.
- Nothing about attaching changes. A download still attaches itself, and several are still choices.
- Tests: the wording for each state of a verb's two boxes, with and without niqqud, and the media
  screenshots at a phone's width.

## PR 2: The site says how to get a recording, and what makes a word stick

- `/he/recordings/`, before `/he/voice/` in the sidebar and added to `published-paths.ts`:
  - why a recording is worth it: real people, different voices, and the stress in the right place more
    often than the computer voice;
  - that Forvo needs a free account to download, once "Steps for me" confirms it;
  - the steps: click “Forvo” in the card helper, listen, download one, and come back. The card helper
    attaches it. The page also covers the Mac's question about the Downloads folder, and choosing among
    several downloads;
  - what to do when Forvo lacks the word: nothing, since Anki reads a word with niqqud aloud. It links
    to `/he/voice/`.
- `/he/voice/` opens by saying that the computer voice is for words without a recording, and its “If a word
  sounds wrong” links to the new page.
- `/he/cards/` gains “Make a word easier to remember”: a picture, a recording, and an example sentence. It
  says what each one does for the learner, and that each is optional. A picture ties חתול to a cat, rather
  than to the English word “cat”. In my old Spanish deck, the cards that asked with a picture alone
  failed least (`spanish-addon.md`).
- `/he/privacy/` links to the new page where it mentions Forvo.

## Verification

- `pnpm lint && pnpm check && pnpm test` for every PR, and the media screenshots for the Audio box.
- `pnpm site` at a phone's width for each page that changes, and `pnpm site:check-external-links`.

## Steps for me

- Before "The site says how to get a recording", open a word on Forvo in a private window. Note what
  “Download” asks for, then what signing up asks for, whether downloads have a limit, and what the license
  says about sharing a deck with recordings in it.
