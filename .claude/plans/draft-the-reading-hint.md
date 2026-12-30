# Let Claude improve the drafted Reading hint

## Context

A Reading card shows ספר without niqqud and asks for “book”. The spelling is also “barber” and “he counted”, so the card
needs a hint. A short Hebrew phrase, like קראתי ספר, is the hardest thing on the page to write, and many learners won't
have Claude to write it.

The app already knows what the word is not. So it drafts the hint itself, as “a noun, not “barber” or “border””, for
every word that needs one. `reading-hint.ts` in `packages/card` writes the draft, and `fields/reading-hint.svelte.ts` in
the editor fills it in and says whether the hint is still the draft. The draft is good enough to keep, and nobody has to
write anything. A learner who wants a better hint can write one.

What is left is to have Claude turn the draft into a Hebrew phrase. Until then, “Suggest with Claude” replaces the draft
as it fills a blank hint.

The Reading card shows a hint in Hebrew or English, and no other card shows it.

`tell-same-english-words-apart.md` is about two Hebrew words with the same English. Where the hint shows on the page is
in `optional-parts-in-one-section.md`.

### What was established

Measured on 2026-12-28, with `homographsOf` on the local index and on my deck's 115 words (read-only):

- **Wiktionary knows when a hint is needed.** 30 of my words have one. `homographsOf` flags 30, and 27 of those have a
  hint. The others are אח, “brother” or “alas”, and שאלה and ילדה, each also a verb's past for “she”.
- **It flagged 1,198 of the 8,839 everyday nouns, adjectives and adverbs that have niqqud**, before a verb's past for
  “she” counted. That adds about 100, such as אהבה, עזרה and כתבה, whose drafts read “a noun, not a verb”. The counts
  below are of the 1,198.
- **Quoting every other reading gives the answer away for about half of them**: 585 have one that shares the word's root
  or English. A noun and a verb with the same letters usually share a root: גשר, “bridge”, would say “not “to construct
  a bridge””. Where Wiktionary gives both roots for a noun, verb or adjective and a reading of another of those kinds,
  they match 83% of the time.
- **Naming the part of speech fixes most of that**, and keeps the hint short. Half are 18 characters or fewer, and 9 in
  10 are 28 or fewer. Only 6 words quote more than three readings, down from 32 that would list more than three.
- **Some still quote a related word**, like “a noun, not “song”” for זמר, “singer”. The count can't say how many, since
  words that share root letters are often unrelated, like שוק, “market” and “calf”. In a sample of 45, fewer than half
  were related.

- **A Hebrew phrase can be the better hint, but can also miss a reading.** מי פה? shows פה in use, and the learner reads
  Hebrew to get it. But my hint for ספר, which Claude wrote, is הספר גדול, and a barber can be big too. The draft always
  covers every reading that the app found.

These are the drafts for some of my words:

| Word | Draft |
| --- | --- |
| גשר, “bridge” | a noun, not a verb |
| ספר, “book” | a noun, not “barber” or “border” |
| שקט, “silence” | a noun, not an adjective |
| מלון, “hotel” | not “melon” |
| פה, “here” | not “mouth” |

## Decisions

### What the draft says

- **It says what the word is not, in English.** The card asks for the English, so a hint may not say what the word is.
  - *Rejected: leaving it to a Hebrew phrase, because that needs Claude or a fluent writer, and a word without either
    would have no hint. Rejected: an English sentence with a blank, like “I read a ___”, because it gives the answer to
    someone who can't read the Hebrew. Rejected: having the learner describe the word, like “a thing, not a person”,
    because the app can do the job with no work.*
- **The part of speech comes first, among nouns, verbs and adjectives.** A reading that it rules out isn't quoted. When
  it rules out every reading, the hint names what they are: “a noun, not a verb”.
  - *Rejected: always quoting the English, because it gives away too many answers. Rejected: quoting it unless the two
    share a root, because Wiktionary gives both roots for only about 6 in 10 of these pairs.*
- **Any other part of speech is never named**, on either side. “Not “mouth”” is a better hint for פה than “an adverb,
  not a noun”, and Wiktionary's particles and interjections have no name that a learner would use.
- **The part of speech rules out a reading only if the word itself is never that.** Wiktionary files one word as two
  parts of speech, so if the word is a noun and an adjective, “a noun” doesn't rule out another adjective.
- **A quoted reading is the first sense of an everyday definition, of 30 characters or fewer**, without its article,
  brackets or final stop. A sense that contains Hebrew is passed over. If none fits, the first sense is used whole.
  *Rejected: a later sense of a long definition, because it can be a fragment: “in case of a lay-off”, for גמל.*
- **Every reading that must be quoted is quoted.** *Rejected: stopping at three, because the card would then be unclear
  again, and only 6 words have more.*
- **A related word is still quoted when nothing else tells the two apart.** A card with two right answers is worse than
  one that narrows them down.

### Replacing the draft

- **The form says why the word has a hint before it says who wrote it.** The other readings come first, then what the
  hint does, then that the card helper drafted it and the learner can edit it or write their own. How to write one is
  folded under that, with קראתי ספר as the example.
  *Rejected: a “Draft” tag beside the label, because it says that the hint is unfinished, and most learners should leave
  it alone. Rejected: showing the advice only once the hint changes, because a learner may want it before they start.*
- **A learner can write the hint in either language.** Once the hint isn't the draft, the form asks them to check it
  against each other reading, in place of the line about the draft. A blank hint asks for one, or offers the draft back.
- **Claude can improve the draft, with a button of its own.** “Improve with Claude” is beside the hint, and shows only
  while the hint is the draft or is blank. So Claude never replaces what a learner wrote. It costs a click on about 1 in
  4 of my words, and skipping it is fine.
  *Rejected: doing it in the click that writes the examples, because that would fill two places on the page.*
- **Claude writes a Hebrew phrase that uses the word and fits none of the other readings.** When it finds none, it can
  name readings that the draft is better without: ones that few people would meet, like “marten” for דלק, or that give
  the answer away, like “song” for זמר. The app then writes the shorter draft. So Claude never writes the
  English itself, and can't translate the word by mistake.
  *Rejected: having Claude reword the English, because only 13 of 1,198 drafts quote anything over 30 characters.*

### Whose hint it is

- **The hint is the app's while it reads exactly as the app would write it.** It then follows the word, its niqqud, its
  part of speech and its meanings as they change. The app never touches any other text, whether the learner or Claude
  wrote it. So nothing needs to record who wrote it, and it works for a draft that was restored or a word opened from
  Anki.
- **A word that needs a hint can't be added or saved without one**, since its Reading card would have two right answers.
  The app fills in a new word's hint, so only a learner who clears it is stopped, and one click puts the draft back.
- **Opening a word from Anki never fills in its hint**, because that would be a change the learner didn't make. A blank
  one that is needed is flagged in amber with the same button.
  *Rejected: letting other changes save without it, because the card would stay broken, and the fix is one click.*
- **Adding or saving waits for a search that is still running**, or Cmd+Enter could add ספר with no hint. A
  search that failed doesn't block, because Wiktionary being unreadable shouldn't stop someone from adding a word.
- **Hebrew hints that are already in a deck stay.**

### Which readings count

- **A word that means the same isn't another reading.** The Reading card asks for the English, so either word is right.
- **A word with the same niqqud and part of speech counts too**, like גזר, “carrot” and “shred”. The note's English
  says which one is its own. When it matches neither, neither is listed.
- **Names, prefixes, suffixes and old senses don't count**, by the rule in
  `packages/card/src/meanings/rare-senses.ts`. So כלב isn't flagged for the name Caleb.
- **Of a verb's forms, the present for “he” and the past for “she” count.** A form that everyday spelling writes with
  another letter doesn't: מְדֻבָּר is מדובר, not מדבר.
  *Rejected: every form of a verb, because that adds over 500 words, and mostly forms that nobody would read there:
  רכבת, “train”, as “you rode”, or גמד, “dwarf”, as an order to play something down.*
- **A vulgar reading counts, and is quoted like any other**, as for כוס, “cup”. Learners are adults, and it is useful to
  know. *Rejected: leaving it out, because the hint would then not cover every reading.*
- **A word without niqqud finds its own entry by its English.** If no entry matches, there is no draft.
- **An obscure reading counts too**, such as “marten” for דלק, because Wiktionary doesn't say how common a word is. This
  matters less now that nobody has to write the hint.

## PR 1: Let Claude improve the hint

- The hint gets a request of its own, with its own prompt, answer schema and guards. Only this one looks up the other
  readings, and it doesn't wait for a verb's prepositions. `suggest.ts`, `SUGGESTED_HINTS` and `suggestBlocker` drop the
  hint, and `HintsAndExamples.svelte` no longer passes them a drafted hint as a blank one. The button's title drops the
  draft too.
- Claude answers with a phrase, or with which of the listed readings to leave out, or with neither. A phrase has to be
  Hebrew without niqqud and use a form of the word, by the same `wordUsage` that checks the examples. The prompt has
  Claude try the phrase against each other reading, with הספר גדול as one that fails.
- `reading-hint.ts` writes the draft from the readings that are left. If Claude would leave out every reading, the draft
  stays as it was.
- “Improve with Claude” sits beside the hint's label. What Claude writes is marked “Suggested”, as its examples are.
  When there is nothing to change, the button says “Claude had nothing better than the draft.”
- Each request keeps its own progress, failure and “You made changes while Claude was answering”, and both can run at
  once. When the answer lands and the button goes away, the focus moves to the hint, if the button had it.
- `askForNoteCheck` already leaves out a hint that is the draft, so Claude never argues with it. The rule in
  `check-prompt.ts` changes to allow a learner's own English that doesn't translate the word.
- `pnpm eval` gains one for the hint, and `suggest` loses its Reading hint cases. The new one has ספר, דלק, זמר and פה,
  and a word whose readings are close enough that no phrase may work. `check` gains an English hint that should pass and
  one that translates the word. `suggest-sefer.json` becomes two recorded replies. **All of these cost money, so ask me
  first.**
- `/he/claude/` names both buttons, and says how many clicks most words take. Measure `CLAUDE_CALL_COST` again from the
  evals.
- Tests: each kind of answer, a phrase that fails each guard, every reading left out, a hint edited while Claude
  answers, both requests at once, one failing while the other lands, and Claude off. Screenshots of the hint, once as
  the draft and once as Claude's phrase.

## Verification

- `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job.
- PR 1 changes a scenario, so also `pnpm build`, then `just lint && just check && just test`. It changes the site, so
  also `pnpm site`, at a phone's width too.

These check the draft, which is already in the app:

- Watch my partner add ספר. If he doesn't notice that he can change the hint, that is fine. If he thinks he has to, the
  line under “Reading hint” is wrong.
- Open אח from my deck. Its hint is flagged, nothing saves without it, and one click fills it in.
- Look at a drafted hint on a Reading card on my phone.

## Left out

- **Replacing the Hebrew hints in my deck.** They already work.
- **Naming only the readings that are in the learner's deck.** The learner meets the others outside Anki, and the hint
  would go out of date as the deck grows.
