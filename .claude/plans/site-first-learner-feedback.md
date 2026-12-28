# Site changes from the first learner

## Context

My partner thinks others would love this, but that few would get through the set-up without someone holding
their hand: too many accounts, before you know whether it's worth it. In one evening we did Anki, the add-on, my
deck, Forvo, AnkiWeb, a $25 phone app, a Claude key and a better voice. Only the first two are needed to start.

The site already separates needed pages from optional ones. This plan says it out
loud, redraws the picture he couldn't read, and answers what he asked. He is one person, so it adds sentences to
pages that exist, and no new page.

### What was established

- **The picture of a card's year copies GitHub's activity graph.** A column is a week, so a square's height means
  its weekday, which has nothing to do with the point. He didn't see that a square was a day.
- **Starting needs no account.** Anki on a computer and the add-on's download are both free without one.
- **“A few minutes a day is enough to remember thousands of words” promises too much.** At about 10 minutes, a
  learner starts some 1,600 cards a year, or about 500 words (`anki-set-up-and-study-time.md`).
- **Raising today's new cards on “Hebrew” with Custom Study leaves “Writing” at its own limit**, so the extra
  cards are Reading and Listening ones. Tried in a throwaway collection.

## Decisions

- **The year is a timeline with its months named**, and a dot for each day the card comes back. The growing gaps
  are the picture. *Rejected: bars that grow with each wait, because they lose how empty the year is. Rejected:
  squares with a row per month, because the reader still has to learn that a square is a day.*
- **The home page names spaced repetition**, and calls it one of the best-proven ways to memorize something.
  *Rejected: “the best way”, because the site says only what it can back up.*
- **Each optional thing says when it becomes worth it**, not only that it's optional.
- **Extra study goes on the site, not in the card helper**, because Anki already has a button for it.
- **Whether a baby girl is a word of her own is the learner's choice**, and the site says how to choose.

## PR 1: Draw a card's year as a timeline

- `YearOfOneCard.astro` keeps its five days from Anki. Its dates count from January 1: January 3 and 16, March 6
  and September 1.
- The first three dots are close together, so their labels need care at a phone's width. The labels are text at
  the page's size, not part of a drawing that shrinks.
- The text above says what spaced repetition is before the picture shows it, and says how many words 10 minutes a
  day teaches in a year.
- Show the picture alone to someone who hasn't used Anki, and ask what it says, before merging.

## PR 2: Say what can wait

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
