# Search for better pictures

## Context

Nearly every word I add gets a picture, which I find through the links beside “Images”: a Google Images search for each
meaning, and one for the Hebrew. The search uses the meaning exactly as the card words it, brackets and labels included,
such as “short (in length or time)”. And an abstract word such as “to depend on” has no obvious picture, however it is
worded.

### What was established

- **66 of the 190 meanings in my deck have brackets**, on 47 of its 115 words, by a count on 2026-12-31. Claude adds
  more, since a meaning says how much of the English the Hebrew covers. 44 of the 190 list several English words, such
  as “a road, path”.
- **A tricky form's searches already leave both out.** `promptImageSearches` in `links.ts` drops brackets and searches each
  synonym alone, because brackets and lists find worse pictures. The word's own searches never got the same treatment.

## Decisions

- **The learner still picks every picture.** `word-sets.md` says why.
- **The search changes, and the meaning doesn't.** The brackets belong on the card.
- **Claude suggests a search only when the plain English wouldn't find a picture**, such as “person leaning on another”
  for “to depend on”. Most words are nouns whose plain English already works.
- **It comes with the meanings, not in a request of its own**, so it adds almost nothing to the price. It also arrives
  first, while the learner is about to look for a picture.

## PR 1: Leave the brackets out of a word's image search

- Each meaning's link searches its first synonym without the brackets or a label such as “(slang)”. It shares the code
  of `promptImageSearches`, and still searches the whole meaning when nothing else is left.
- One link for each meaning, as today. *Rejected: a link for each synonym, as a tricky form has, because a verb with four
  meanings would get a dozen.*
- Tests: unit tests beside `promptImageSearches`, for brackets, a label, several synonyms, and a meaning that is all
  brackets.

## PR 2: Claude suggests what to search for

- Each meaning in the answer to “Improve with Claude” gains a search phrase, or null. The guard keeps only a short,
  plain English phrase that differs from the search above.
- The phrase takes the place of that meaning's search, and the link's label shows it, so the learner sees what will be
  searched for. It goes when the learner rewords the meaning, and it is never saved with the word.
- The prompt says what makes a good search: something a camera could show, in two to five words.
- `pnpm eval meanings` gains a rule: null for nouns such as “dog” and “table”, and a phrase for about ten words that are
  hard to picture. Whether the phrases find good pictures is for me to try by hand. **It changes the meanings prompt, so
  the whole eval has to run, for about $1. Ask me first.**
- `/he/better-cards/`, which says how to find a picture, gains a sentence on it.
- Tests: the guard, and a reworded meaning going back to its own search. A screenshot of the `media` section with a
  phrase.

## Verification

- `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job.
- After PR 1, open five words whose meanings have brackets, and compare the old search with the new one.
