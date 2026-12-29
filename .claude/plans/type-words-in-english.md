# Type words in English

## Context

A new word has to be typed in Hebrew. A learner who types “dog” is told “Type the word in Hebrew letters, like כלב”.
Watching my partner use the card helper convinced me that this has to change. English is also faster to type, even for me.

With this plan, the “Word” box takes either language. For “dog”, the form offers כֶּלֶב and כַּלְבָּה from Wiktionary.
Picking one goes on exactly as if the learner had typed it in Hebrew.

`word-sets.md` uses the same lookup for a whole list of words, so this plan goes first.

### What was established

Measured on 2026-12-28 with a throwaway script, which searched the English definitions in the local index. The 216
test words are a beginner's: animals, colors, food, family, and everyday verbs. Claude chose them and judged the answers,
so no fluent speaker has checked them.

- **Wiktionary's definitions are enough**, with no AI and nothing more to download. The right Hebrew word came up for 214
  of the 216.
- **Most are exact.** For 208, the English is one whole sense of a definition, once “shoes” also looks for “shoe”. For 6
  more it is only part of one: רופא is “medical doctor, physician”, and קשה is “hard (difficult)”.
- **There are few to choose from.** 124 words have two or more exact matches. Half have two or fewer, and none has more
  than 9.
- **One exact match can be the wrong word.** For “doctor” it is דּוֹקְטוֹר, the title, and רופא comes up only as part of a
  definition. “Bird” does the same with עוף and ציפור.
- **Wiktionary lacks some everyday English**: “mom”, “dad” and “to be” find nothing right, and “grandma” finds only
  סבתוש.
- **On my deck's 115 words**, exact matches alone find 107, and 87 come first. That flatters the lookup, since many of
  my meanings are Wiktionary's own wording.
- **The index can hold the English in the table it has.** `toLookupKey` leaves English words as they are, so an English
  key never equals a Hebrew one. It takes about 41,000 more rows, which add 2 MB to the index and about 0.5 MB to the
  download.
- **Picking an entry never leaves English in the word.** I tried it on 3,000 entries. For 116 verbs the word is left
  blank, since Wiktionary gives their infinitive only with niqqud.

## Decisions

- **One box takes both languages**, and the letters say which it is.
  *Rejected: a box or a switch for English, because it is one more thing to understand before the first word.*
- **Wiktionary finds the word, not Claude.** So it is free, instant, and there for every learner.
  *Rejected: asking Claude to translate, because it needs a key and a wait, for the few words that Wiktionary misses.
  Rejected: a translation site, because the app reaches no third-party site.*
- **The learner always picks, even from one choice**, as with Hebrew. “Doctor” shows why.
- **Exact matches come first, and all of them show.** Below them come the words whose definition only mentions the
  English: the first four, with the rest behind “Show more”. A rare sense or a name counts as one of these, so “garden”
  still finds גן, which Wiktionary calls dated.
  *Rejected: sorting by how common each word is, because that is another file to ship, and the exact matches all show at
  once.*
- **Each choice shows the definition that matched.** For “nurse”, אחות shows “nurse”, though its first definition is
  “sister”.
- **After the pick, nothing depends on which language was typed.** Every everyday meaning starts checked, so “nurse” also
  brings “sister”. *Rejected: checking only the meaning that was typed, because then the two languages would follow
  different rules.*
- **The way a learner types doesn't matter.** Capitals and “the” are ignored, “know” and “to know” both find the verb, and
  a plural also looks for its singular.
- **A short list of our own covers everyday English that Wiktionary lacks**, such as “mom” for “mother”. It maps English
  to English, so Wiktionary still chooses the Hebrew.
- **The deck is searched by meaning.** If it already has כלב, typing “dog” offers to edit that word.

## PR 1: File each Wiktionary entry under its English

- `build.ts` files each lemma in `keys` under the senses of its definitions too, by `senseKeys`. It also files the last
  word of a sense, for “medical doctor”, and a short aside, for “hard (difficult)”. It skips an aside that starts a
  definition, since that is a label such as “(colloquial)”.
- `senseKeys` moves to `packages/dictionary/src/senses.ts`, because `dictionary` can't import `card`. “Fill in the rest
  from Wiktionary's translations” in `tell-same-english-words-apart.md` needs the same move, so whichever lands second
  finds it done.
- `INDEX_SCHEMA_VERSION` goes up by one, in `build.ts` and in the add-on's `dictionary.py`. Nothing else changes in
  Python, and the dictionary file stays the same.
- `lookUpEnglish`, beside `lookUp`, sends the same query and returns each candidate with the definition that matched.
  Putting them in order is a pure function in `packages/card`, since it needs `rare-senses.ts`.
- Plurals and our own list are handled as the learner types, not in the index. `english-plural.ts` already has the
  irregular ones, like “teeth”.
- Tests, on real lines: “dog”, “to know” and “know”, “nurse”, “doctor”, “shoes”, “teeth”, “mom”, “garden” and “France”.
  A Hebrew lookup gives what it gave before.

## PR 2: Type a word in English

- In `CardEditor.svelte`, `needsHebrewLetters` chooses the lookup instead of stopping it. “Undo and choose another”
  brings back the English.
- Until there is a part of speech, the box is labelled “Word, in Hebrew or English”, and its direction follows the text.
- `DictionaryEntries.svelte` asks “Which word for “dog” do you mean?”. With no match, it says “Wiktionary has no
  Hebrew word for “skateboard”. Try another English word, or type the word in Hebrew.”
- `DeckCheck.svelte` finds the deck's words through `findSameMeaningNotes`.
- `missingInputs` counts a word without Hebrew letters as missing. Today a learner who fills in the rest by hand can add
  “dog” as the Hebrew.
- The help for a first word becomes “Type a word you want to learn, in Hebrew or English, like כלב or “dog”.”
- On the site, `/he/adding-words/` says that either language works, and `/he/get-started/` stops sending everyone to set
  up a Hebrew keyboard first. `/he/keyboard/` says that Writing cards still need one. Run `refresh-showcase`.
- Tests: a pick, its undo, a verb left without an infinitive, no match, a word already in the deck, and switching
  language halfway. Screenshots of `word`.

## Verification

- Both PRs: `pnpm lint && pnpm check && pnpm test`. PR 1 changes the index, so also `pnpm build`, then `just lint && just
  check && just test`.
- After PR 1, run the 216 words through `lookUpEnglish`. It should find at least 210. The words aren't in the repo, so
  write a new list from any beginner's textbook if they are gone.
- After PR 2, in `pnpm sandbox new-learner`, add “dog” without typing any Hebrew.
- After PR 2, watch my partner add a few words. If he picks a wrong match, the order or the definitions shown are what to
  fix.
- `pnpm site`, at a phone's width too.

## Left out

- **Hebrew spelled in English letters**, like “kelev”. It gets the message for no match.
- **Asking Claude when Wiktionary finds nothing.** Wait to see how often that happens.

## Open

- **Open:** what “one” should give. Wiktionary files אחת as a form of אחד, so the form offers only אחד, as it does today
  for a learner who types אחת. But counting uses the feminine.
- **Open:** what “to have” should give, since Hebrew says it with יש. Today it would offer ליהנות, “to enjoy”.
