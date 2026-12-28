# Site changes from the first learner

## Context

My partner thinks others would love this, but that few would get through the set-up without someone holding
their hand: too many accounts, before you know whether it's worth it. In one evening we did Anki, the add-on, my
deck, Forvo, AnkiWeb, a $25 phone app, a Claude key and a better voice. Only the first two are needed to start.

The site already separates needed pages from optional ones. This plan says it out loud, and answers what he asked.
He is one person, so it adds sentences to pages that exist, and no new page.

### What was established

- **Starting needs no account.** Anki on a computer and the add-on's download are both free without one.
- **Raising today's new cards on “Hebrew” with Custom Study leaves “Writing” at its own limit**, so the extra
  cards are Reading and Listening ones. Tried in a throwaway collection.

## Decisions

- **Each optional thing says when it becomes worth it**, not only that it's optional.
- **Extra study goes on the site, not in the card helper**, because Anki already has a button for it.
- **Whether a baby girl is a word of her own is the learner's choice**, and the site says how to choose.

## PR 1: Say what can wait

- **Home page**: the last section says that you don't need an account.
- **`/he/get-started/`** opens with what it takes: two free apps, and no account. It ends with what can wait, each
  with when to come back for it:
  - your phone, once you've studied for a few days;
  - recordings from Forvo, when a computer voice says a word wrong;
  - Claude, when hints and examples take too long to write;
  - a better voice, if the computer's bothers you.
- **`/he/phone/`** says that AnkiMobile costs about $25, once, and to try Anki on a computer first.
- **`/he/studying/`** gains “On a day with more time”: click “Hebrew”, then “Custom Study”, then “Increase today's
  new card limit”. More new cards today also means more reviews over the next days.
- **`/he/better-cards/`** gains a short part on a word with a form for a man and one for a woman. A card for תינוק
  already shows תינוקת on its back, so one word is usually enough. Make two when they look different, like אח and
  אחות, or to be quizzed on both.
- **`/he/recordings/`** says to skip a recording that's hard to understand, since Anki can read the word aloud.
- `site.md` says that `/he/get-started/` doesn't explain Claude. It still doesn't, but now links to it.

## Verification

- `pnpm lint && pnpm check && pnpm test`, and `pnpm site` for each changed page, at a phone's width too.
- In `just sandbox-anki`, follow the Custom Study steps as written.

## Open

- **Open:** whether AnkiWeb, in a phone's browser, is good enough to try before paying for AnkiMobile. Check that it
  plays recordings, reads a word aloud, and takes typed Hebrew. If it does, `/he/phone/` offers it first.
