# Draft the Reading hint from Wiktionary

## Context

A Reading card shows ספר without niqqud and asks for “book”. The spelling is also “barber” and “he counted”, so the card
needs a hint. Today the card helper lists the other readings and asks the learner for a short Hebrew phrase, like
קראתי ספר. That is the hardest thing on the page to write, and many learners won't have Claude to write it.

The app already knows what the word is not. So it writes the hint itself, as “a noun, not “barber” or “border””, for
every word that needs one. Nobody has to write anything, and Claude no longer writes hints.

`tell-same-english-words-apart.md` is about two Hebrew words with the same English. Where the hint shows on the page is in
`optional-parts-in-one-section.md`.

### What was established

Measured on 2026-12-28, with `homographsOf` on the local index and on my deck's 115 words (read-only):

- **Wiktionary knows when a hint is needed.** 30 of my words have one. `homographsOf` flags 28, and 27 of those have a
  hint. The other is אח, “brother” or “alas”.
- **It flags 1,198 of the 8,839 everyday nouns, adjectives and adverbs that have niqqud.**
- **Quoting every other reading gives the answer away for about half of them**: 585 have one that shares the word's root
  or English. A noun and a verb with the same letters usually share a root: גשר, “bridge”, would say “not “to construct a
  bridge””. Where Wiktionary gives both roots for a noun, verb or adjective and a reading of another of those kinds, they
  match 83% of the time.
- **Naming the part of speech fixes most of that**, and keeps the hint short. Half are 18 characters or fewer, and 9 in 10
  are 28 or fewer. Only 6 words quote more than three readings, down from 32 that would list more than three.
- **Some still quote a related word**, like “a noun, not “song”” for זמר, “singer”. The count can't say how many, since
  words that share root letters are often unrelated, like שוק, “market” and “calf”. In a sample of 45, fewer than half
  were related.

These are the drafts for some of my words:

| Word | Draft |
| --- | --- |
| גשר, “bridge” | a noun, not a verb |
| ספר, “book” | a noun, not “barber” or “border” |
| שקט, “silence” | a noun, not an adjective |
| מלון, “hotel” | not “melon” |
| פה, “here” | not “mouth” |

## Decisions

### What the hint says

- **It says what the word is not, in English.** The card asks for the English, so a hint may not say what the word is.
  - *Rejected: a Hebrew phrase, because it needs Claude or a fluent writer. It gives better reading practice, so a learner
    can still write one. Rejected: an English sentence with a blank, like “I read a ___”, because it gives the answer to
    someone who can't read the Hebrew. Rejected: having the learner describe the word, like “a thing, not a person”,
    because the app can do the job with no work.*
- **The part of speech comes first, among nouns, verbs and adjectives.** A reading that it rules out isn't quoted. When
  it rules out every reading, the hint names what they are: “a noun, not a verb”.
  - *Rejected: always quoting the English, because it gives away too many answers. Rejected: quoting it unless the two
    share a root, because Wiktionary gives both roots for only about 6 in 10 of these pairs.*
- **Any other part of speech is never named**, on either side. “Not “mouth”” is a better hint for פה than “an adverb, not
  a noun”, and Wiktionary's particles and interjections have no name that a learner would use.
- **The part of speech rules out a reading only if the word itself is never that.** Wiktionary files one word as two
  parts of speech, so if the word is a noun and an adjective, “a noun” doesn't rule out another adjective.
- **A quoted reading is its first everyday sense of 30 characters or fewer**, without its article, brackets or final stop.
  A sense that contains Hebrew is passed over. If none fits, the first sense is used whole.
- **Every reading that must be quoted is quoted.** *Rejected: stopping at three, because the card would then be unclear
  again, and only 6 words have more.*
- **A related word is still quoted when nothing else tells the two apart.** A card with two right answers is worse than
  one that narrows them down.

### Whose hint it is

- **The hint is the app's while it reads exactly as the app would write it.** It then follows the word, its niqqud, its
  part of speech and its meanings as they change. Any other text is the learner's, and the app never touches it. So
  nothing needs to record who wrote it, and it works for a draft that was restored or a word opened from Anki.
- **A new word that needs a hint can't be added without one.** It costs nothing, since the app fills the hint in. Only a
  learner who clears it is stopped, and one click puts the draft back.
- **Opening a word from Anki never fills in its hint**, because that would be a change the learner didn't make. A blank
  one that is needed is flagged in amber with the same button, and doesn't block a save.
- **Adding waits for a search that is still running**, or Cmd+Enter could add ספר with no hint. A search that failed
  doesn't block, because Wiktionary being unreadable shouldn't stop someone from adding a word.
- **Hebrew hints that are already in a deck stay.**

### Which readings count

- **A word that means the same isn't another reading.** The Reading card asks for the English, so either word is right.
- **Names and old senses don't count**, by the rule in `packages/card/src/meanings/rare-senses.ts`. So כלב isn't
  flagged for the name Caleb.
- **Of a verb's forms, the present for “he” counts, and from PR 4 the past for “she”.** A form that everyday spelling
  writes with another letter doesn't: מְדֻבָּר is מדובר, not מדבר.
  *Rejected: every form of a verb, because that adds over 500 words, and mostly forms that nobody would read there: רכבת,
  “train”, as “you rode”, or גמד, “dwarf”, as an order to play something down.*
- **A word without niqqud finds its own entry by its English.** If no entry matches, there is no draft.
- **An obscure reading counts too**, such as “marten” for דלק, because Wiktionary doesn't say how common a word is. This
  matters less now that nobody has to write the hint.

### On the cards

- **The hint shows only on the Reading card.** The backs of the Writing and Listening cards drop it, because it says
  nothing once the answer is showing. The Reading back repeats its front, so the hint stays there.

## PR 1: Show the hint only on the Reading card, in either language

- `Reading.front.html` drops `lang="he"` from the hint, since a hint can now be in either language. `.reading-hint`
  already takes its direction from its text. `Writing.back.html` and `Listening.back.html` drop the hint.
- I edit the three in Anki, and then `pnpm snapshot-note-type` records them. `set_up.py` brings other learners' cards up
  to date the next time they add or save a word.
- In `note-type.ts`, the field's `description` becomes “Optional. Says which word it is, if the spelling is unclear”. It
  loses `rtl`, which only sets how Anki's own editor shows the field.
- `tell-same-english-words-apart.md` changes the Writing back too, so whichever lands second takes its snapshot after the
  first.
- Look at a Hebrew hint and an English one on a real card, in Anki and on a phone.

## PR 2: Draft the hint

- A pure `packages/card/src/reading-hint.ts` writes the draft from `homographsOf`'s answer, the word's part of speech and
  the parts of speech of its own entries. It isn't in `checks/`, whose files never fill a field. `homographsOf` returns
  the last of these too, since only it knows which entries are the word's own.
- `checks/meanings.ts` gains a function that gives a definition's senses as they are written, since `senseKeys`
  lowercases “Libyan”.
- `CardEditor.svelte` puts the draft in a new word's blank hint, and replaces it when the search answers again. While a
  search runs again, the last draft holds. A hint that the learner cleared stays blank.
- `OtherReadings.svelte` still lists the readings with their niqqud, under “ספר could also be read as:”. It is quiet while
  there is a hint, and amber while there isn't, with a button: “Use “a noun, not “barber” or “border”””.
- `SaveBar.svelte` names a missing hint as it names any other missing input. It says so when it is waiting for the search.
- `field-help.ts`: the help says that the card shows the hint with the Hebrew, and folds away that a short Hebrew phrase
  like “קראתי ספר” works too, but not the English of the word.
- `/he/cards/`, `/he/better-cards/` and `/he/adding-words/` say that the card helper writes this hint. Run
  `refresh-showcase`, whose cards type קראתי ספר today.
- Tests, on real entries: each row of the table above, verbs as the word and as the reading, a word that is itself two
  parts of speech, a sense with Hebrew in it, one that is too long, and four readings. In the editor: a draft that
  follows a changed meaning, one that was edited, cleared or put back, a restored draft, a word from Anki with and
  without a hint, a search still running, and one that failed. Screenshots of `hints-and-examples` and `save`.

## PR 3: Stop asking Claude for the hint

- `suggest.ts` drops the hint from its prompt, its answer and its guards, and no longer looks up the other readings.
  `SUGGESTED_HINTS` and `suggestBlocker` drop it too.
- `check.ts` leaves out a hint that is the app's, so Claude never spends the learner's money on it or argues with it. It
  still reads one that the learner wrote. Its rule changes to allow English that doesn't translate the word.
- The evals drop their Reading hint cases from `suggest`, and `check` gains an English hint that should pass and one that
  translates the word. `suggest-sefer.json` is recorded again. **Both cost money, so ask me first.**
- `/he/claude/`, `/he/get-started/` and the header's offer say what Claude still writes. Measure `CLAUDE_CALL_COST` again
  from the evals.

## PR 4: Notice when a word is also a verb's past for “she”

- This finds שאלה, “question”, which is also “she asked”. A word that the app misses now gets no hint at all. It takes the
  words that need one up by about 100, such as אהבה, עזרה and כתבה, and adds שאלה and ילדה in my deck. Their hints read
  “a noun, not a verb”.
- The index keeps each verb's past for “she”, pointed, as it keeps the presents. `source.ts` takes it from the
  conjugation table, whose tags are “feminine”, “past”, “singular” and “third-person”.
- `INDEX_SCHEMA_VERSION` goes up by one, in `build.ts` and in the add-on's `dictionary.py`. The dictionary file doesn't
  change, so there is nothing to download or upload again.
- `readingSpelledAs` in `packages/dictionary/src/readings.ts` counts that form, unless everyday spelling writes it with
  another letter. As well as the checks a present gets, it leaves out a verb whose title has a letter that its own
  pointed past lacks: בִּהֵל is titled ביהל, so בִּהֲלָה is ביהלה and not בהלה.
- `OtherReadings.svelte` says whose past it is: “שָׁאֲלָה, the past tense of “to ask” for “she””.
- The audio box uses the same readings, so it also warns that a recording of שאלה may say שָׁאֲלָה.
- Tests, on real lines from the dictionary: שאלה, ילדה, בהלה for the letter, צרה, whose two readings share their niqqud,
  and a word that means the same as the verb. The Python test that both sides agree on the index still passes.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job.
- PR 1, 3 and 4 change the note type, a scenario or the index, so also `pnpm build`, then
  `just lint && just check && just test`.
- Each PR that changes the site: `pnpm site`, at a phone's width too.
- Before PR 2 merges, I read the drafts for my 28 words and for 50 others. If more than a few mislead, the rule changes
  first.
- After PR 2, in `pnpm sandbox no-claude-key`: ספר gets its hint with no typing, and Cmd+Enter twice adds it.
- After PR 4, open אח from my deck. Its hint is flagged, and one click fills it in.

## Left out

- **Replacing the Hebrew hints in my deck.** They already work.
- **Naming only the readings that are in the learner's deck.** The learner meets the others outside Anki, and the hint
  would go out of date as the deck grows.
