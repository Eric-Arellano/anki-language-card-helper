# Search for better pictures

## Context

Nearly every word I add gets a picture, which I find through the links beside “Images”: a Google Images search for each
meaning, and one for the Hebrew. A meaning's search is its first synonym, without brackets, from `meaningImageSearches`
in `links.ts`. But an abstract word such as “to depend on” has no obvious picture, however it is worded.

## Decisions

- **The learner still picks every picture.** `word-sets.md` says why.
- **The search changes, and the meaning doesn't.** The brackets belong on the card.
- **Claude suggests a search only when the plain English wouldn't find a picture**, such as “person leaning on another”
  for “to depend on”. Most words are nouns whose plain English already works.
- **It comes with the meanings, not in a request of its own**, so it adds almost nothing to the price. It also arrives
  first, while the learner is about to look for a picture.

## PR 1: Claude suggests what to search for

- Each meaning in the answer to “Improve with Claude” gains a search phrase, or null. The guard keeps only a short,
  plain English phrase that differs from the search above.
- Meanings that only their brackets tell apart, such as “hard (difficult)” and “hard (resistant to pressure)”, share one
  link. `meaningImageSearches` takes only their English, so it has to take the phrases too, and then drop repeats.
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
