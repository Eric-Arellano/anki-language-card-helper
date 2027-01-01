# Stop Claude from suggesting the same meaning twice

## Context

“Improve with Claude” gave my saved לקחת both “to take (someone an amount of time)” and “to take (someone time)”. I took
them for two meanings, and my card ended up with “to take (someone an amount of time)” with ל and “to take (time)” with
את. That is one more thing to learn at every review, and it teaches nothing new.

The Meanings section now keeps what the card teaches apart from what is only offered, and on a saved word a new meaning
waits to be added. So a repeat no longer gets onto a saved card by itself, but it is still there to add by mistake, and
on a new word it starts on the card.

### What was established

- **Claude splits one definition into two meanings that say the same.** The saved answer for the eval case “lakachat, one
  definition checked” makes both “to take (an amount of time)” with את and “to take (someone) time” with ל from
  Wiktionary's “to take (last or expend an amount of time)”. `pnpm eval meanings --only lakachat --verbose` prints it
  for free.
- **The prompt asks for that split.** `VERB_RULES` in `meaning-rules.ts` says to give the person and the thing a meaning
  each where their prepositions differ. That is right for לומר, where “to say (something)” and “to tell (someone)” are
  different English.
- **The prompt also asks for a second kind of repeat.** `meanings.ts` says that a definition that says the same as one of
  the learner's lines still gets a meaning of its own. `withoutRepeatedOffers` then drops it, but only where the English
  and the preposition match exactly, so the same meaning in other words is offered.
- **The eval doesn't notice either kind.** It marks that answer wrong only for combining two other definitions.
- Not known: how many other words this happens to. Only 8 of the 50 `meanings` cases had a saved answer on 2026-12-31,
  and I saw no other repeat in them.

## Decisions

- **Fix it in the prompt, and grade it.** *Rejected: having the code compare the English of two meanings, because “to take
  (an amount of time)” and “to take (someone) time” share too few words to tell them from two real meanings.*
- **The person and the thing share one meaning when the English would be nearly the same**, and keep one each when it
  differs, as for לומר and לספר.
- **Open:** which preposition the shared meaning takes. I suggest the person's, so ל for לקחת, because it is the one a
  learner wouldn't guess: לקח לי שעה. The time itself rarely has את.
- **Claude says which of the learner's lines a definition repeats**, rather than the code guessing. It puts the
  definition's number on that line, which the prompt now forbids.

## PR 1: No meaning twice

Both fixes change the prompt, so they land together and the eval is paid for once.

- In `VERB_RULES`, limit the rule on the person and the thing as decided above, with “to take (someone time)” as the
  example.
- In `meanings.ts`, a definition that says the same as one of the learner's lines goes in the `definitions` of that line
  instead of getting a meaning of its own.
- `toMeaningSuggestions` now turns a meaning with both a line and definitions into one for each. Instead, it keeps the
  definitions as ones that the line covers.
- On a word opened from Anki, a definition that a line covers isn't offered. Where the learner picked the entry, it still
  is, since they asked to see what Wiktionary has.
- The eval's cases can name English that only one meaning may hold, graded as `REPEATED`. “Time” is that for לקחת. A new
  case has my saved card's lines, in their own words, beside Wiktionary's definitions. The cases that need a meaning for
  the person and one for the thing stay as they are, and must still pass.
- **Run `pnpm eval meanings --only lakachat --pay` while trying wordings, at 2 to 4 cents an answer, and the whole eval
  once at the end, for under $1. Ask me before each.** Claude doesn't always answer the same, so grade three answers of
  the לקחת cases with `--runs 3`.
- Tests: unit tests that the guard keeps a line's covered definitions, in place of the one that it splits them; that a
  covered definition isn't offered on a saved word; and that it is where the entry was picked. Unit tests for the
  grader's new rule.

## Verification

- `pnpm lint && pnpm check && pnpm test`.
- With my key, and asking first: open לקחת from my deck, and click “Improve with Claude”. Nothing under “Not on your card”
  says what the card already does.
