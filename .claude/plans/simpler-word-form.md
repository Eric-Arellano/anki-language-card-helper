# A simpler word form

## Context

My partner made his first word with me telling him what to do in each section. The card helper gives every
part the same weight, and only the save bar says that most of it is optional. He loved adding a picture, but
needed to be told how. Most of what overwhelmed him was setting up accounts, which the site now puts off until
a learner has tried about 10 words. This plan is the form's part.

It must not cost a learner anything on their hundredth word, so nothing they use on most words may hide. Hints are in
`hints-and-examples-without-claude.md`, which follows the rule for a waiting field below.

### What was established

My deck's 115 words, read-only, 2026-12-28:

| Field | Words that have it |
| --- | --- |
| Examples | 99% |
| Images | 96% |
| Audio | 95% |
| Reading hint | 26% |
| Variant 1 | 16%, and none has a second |
| Notes | 10% |

- **A variant's image search is poor.** The plural of תינוק searched for “good babies, infants”, since the search
  uses the whole prompt. 11 of my 19 prompts start with “good”, which is there only for the matching טוב.

## Decisions

- **A field most words leave blank waits behind a button**: the Reading hint, a variant, and Notes. Images, recordings
  and examples always show.
  *Rejected: folding everything optional, because nearly every word would need the extra click.*
- **A waiting field opens itself when the word needs it.** It shows while the app flags it, once it holds text,
  whoever wrote it, and once its button is clicked. A blank one that nobody opened goes away with its flag.
- **Notes stays, behind a button.** *Rejected: removing it for new words, because a word that has a note still
  needs the field, so it saves no code.*
- **The form says once where the required part ends**, in a few words between “Grammar” and “Media”.

## PR 1: Say how to add a picture

- `ImagesInput.svelte` leads with its steps: “Search for”, the links, then “Copy a picture, and paste it here”,
  with the keys. “Choose files” comes last.
- A noun's variant searches for its prompt without a leading “good”, its brackets, and any synonym after the
  first: “good babies, infants” searches for “babies”. The link shows what it searches for, as today. The rule is
  a pure function beside `buildLinkUrl` in `links.ts`, tested on my real prompts.
- The prompt itself keeps its “good”, since the answer has טובים. A word's own image links stay as they are.
- `/he/better-cards/` describes these steps, so it changes with them. Screenshots of `media` and
  `hints-and-examples`, and `refresh-showcase`.

## PR 2: Say where the required part ends, and put Notes behind a button

- “The rest is optional”, between “Grammar” and “Media”. The save bar's “Ready to add. Everything else is
  optional.” becomes “Ready to add.”, so the form says it once.
- With neither in use, the “Unusual variants” and “Notes” sections become one row: “+ Add a variant” and “+ Add a
  note”. Each section shows once its field does.
- `variantsShown` in `CardEditor.svelte` already keeps a variant's fields back until something fills them. Notes
  follows the same rule.
- `InputLink.svelte` can point at a field that isn't shown, such as when Claude finds a problem in one. Following
  the link opens the field first.
- `writing-for-learners.md` says that every section shows on every card, so this PR changes that rule to the first
  two decisions above.
- Screenshots of every section, since the page's shape changes, and `refresh-showcase`.

## Verification

- `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job.
- In `pnpm sandbox no-claude-key`, a word with nothing optional shows no Notes box, and Cmd+Enter twice adds it.
- In `pnpm sandbox new-learner`, watch someone who has never seen the card helper add a word with a picture,
  without my help.
