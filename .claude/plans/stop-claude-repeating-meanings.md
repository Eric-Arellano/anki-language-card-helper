# Stop Claude from suggesting the same meaning twice

## Context

“Improve with Claude” can suggest a meaning that the word already has, in other words and with the same preposition. Beside a
learner's “to see” for לראות it gives “to see, perceive”, both with את. That is one more thing to learn at every review, and
it teaches nothing new.

The Meanings section now keeps what the card teaches apart from what is only offered, and on a saved word a new meaning
waits to be added. So a repeat no longer gets onto a saved card by itself, but it is still there to add by mistake, and
on a new word it starts on the card.

### What was established

- **The prompt asks for the repeat.** `meanings.ts` says that a definition that says the same as one of the learner's lines
  still gets a meaning of its own. `withoutRepeatedOffers` then drops it, but only where the English and the preposition
  match exactly, so the same meaning in other words is offered.
- **Five of the 51 saved answers for the `meanings` eval repeat a line so**: those for לראות, לעזור, לשמור, נכון and כלב. Each
  is a definition in other words, such as “right, correct” beside “correct”. `pnpm eval meanings --verbose` prints them for
  free. Read on 2026-12-31.
- **The eval doesn't notice.** It passes the ones for לראות, לעזור, נכון and כלב.
- **Claude also gives the same meaning with two prepositions**, in two of the answers. For לקחת, “to take (an amount of time)”
  has את and “to take (someone an amount of time)” has ל, because `VERB_RULES` in `meaning-rules.ts` asks for the person and the
  thing apart. For להסתכל, where the learner chose ב, “to look at” comes again with על.

## Decisions

- **Fix it in the prompt, and grade it.** *Rejected: having the code compare the English of two meanings, because real
  meanings share English too, as “to work (at a job)” and “to work, function (of a device)” do for לעבוד.*
- **Only a meaning with the same preposition is a repeat.** One with another preposition stays a meaning of its own, since
  the card quizzes each preposition. *Rejected: one meaning for the person and the thing where the English is nearly the
  same, as for לקחת, because that also describes pairs worth keeping, such as “to give (something)” with את and “to give to
  (someone)” with ל. לקחת is the only word known to need it, and the learner can uncheck one.*
- **Claude says which of the learner's lines a definition repeats**, rather than the code guessing. It puts the
  definition's number on that line, which the prompt now forbids.

## PR 1: No meaning twice

- In `meanings.ts`, a definition that says the same as one of the learner's lines, with the same preposition, goes in the
  `definitions` of that line instead of getting a meaning of its own. The rule on the person and the thing in `VERB_RULES`
  stays as it is.
- `toMeaningSuggestions` now turns a meaning with both a line and definitions into one for each. Instead, it keeps the
  definitions as ones that the line covers.
- On a word opened from Anki, a definition that a line covers isn't offered. Where the learner picked the entry, it still
  is, since they asked to see what Wiktionary has. A meaning that the same definition gives with another preposition is
  offered in both.
- The eval's cases can name English that only one meaning with each preposition may hold, graded as `REPEATED`. “See”
  is that for לראות, and “correct” for נכון. A new case has my saved card's lines for לקחת, in their own words, beside
  Wiktionary's definitions. The cases that need a meaning for the person and one for the thing stay as they are, and must
  still pass.
- **Run `pnpm eval meanings --only lirot --pay` while trying wordings, at 2 to 4 cents an answer, and the whole eval once at
  the end, for a little over $1. Ask me before each.** Claude doesn't always answer the same, so grade three answers of the
  לראות and נכון cases with `--runs 3`.
- Tests: unit tests that the guard keeps a line's covered definitions, in place of the one that it splits them; that a
  covered definition isn't offered on a saved word, but its meaning with another preposition is; and that it is where the
  entry was picked. Unit tests for the grader's new rule.

## Verification

- `pnpm lint && pnpm check && pnpm test`.
- With my key, and asking first: open לקחת from my deck, and click “Improve with Claude”. Nothing under “Not on your card”
  says what the card already does with the same preposition.
