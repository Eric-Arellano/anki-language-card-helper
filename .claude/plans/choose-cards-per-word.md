# Choose which cards a word makes

## Context

Every word makes a Reading, a Writing and a Listening card. Not every learner wants all three, and not
every word deserves them:

- Some learners won't want Listening at all.
- Writing is the most work, and it is wasted on a word the learner will never say. The cards I failed most
  in my old Spanish deck were literary words like *piafar* (`spanish-addon.md`).

`spanish-addon.md` already decides that Writing is a choice per word. Hebrew needs the same thing, so it is
built here first.

### What was established

Tried in throwaway collections, 2026-12-26:

- **Suspending a card leaves it out cleanly.** It asks for no full sync, the card stays suspended through
  later saves, and one Undo takes back both the word and the suspension.
- **A deleted card comes back** the next time the word is saved.
- **A field that hides a card asks for a full sync** when it is added to the note type. Filling it in after
  the card exists leaves an empty card behind.
- **A suspension doesn't travel with a shared deck.** Exported without scheduling, as `/he/sharing/` says to,
  every card arrives unsuspended.
- **The page can already read the choice.** `findNotes` answers `note:Hebrew card:Listening -tag:leech`, whose
  largest ID is the newest word, and then `nid:… card:Listening is:suspended`.
- **Few words are rare.** Wiktionary labels every meaning old or seldom said for 417 of its 11,595 nouns,
  verbs, adjectives and adverbs, by the rule in `packages/card/src/meanings/rare-senses.ts`.

## Decisions

- **An unchecked card is made and suspended.** The learner can turn it on later, here or in Anki.
  *Rejected: a field that hides the card, because of the full sync and the empty cards. Rejected: deleting
  the card, because it comes back.*
- **The choice is in the review step**, where the sentence that names the cards becomes checkboxes. It takes
  no more room on the page, and two presses of Cmd+Enter still add a word.
- **Reading, Writing and Listening each have a checkbox, and at least one stays checked.** A variant has none,
  because the learner already chose it by filling it in.
- **Listening starts as it was on the newest word in the deck**, so unchecking it once turns it off until the
  learner checks it again. Anki holds the choice, so there is no setting to store. *Rejected: a setting in
  Anki's Tools menu, because it would be the card helper's first settings screen.*
- **Writing starts unchecked when Wiktionary labels every meaning of the picked entry old or seldom said**, and
  the review says why. Rare meanings already start unchecked by the same rule. Any other word starts with
  Writing checked, whatever the last word had, so a literary word never turns Writing off for the next one.
- **Turning a card type off doesn't touch the words already in the deck.** `/he/cards/` says how to suspend
  those in Anki's Browse window.
- **The page sends the names of the cards to suspend, and `writes.py` suspends only cards of that word.** It
  joins the add's Undo.
- **A save changes only the cards whose checkbox the learner changed**, so it never wakes a card they suspended
  in Anki for another reason.

## PR 1: Leave out a card when adding a word

- `add_note` in `writes.py` takes the card types to suspend, and refuses a name the note type lacks or a list
  that would leave no card. The cases go in `tests/contract/page-writes.json`.
- `SaveReview.svelte` shows the checkboxes for the cards `cardsMadeBy` names, and what Writing says for a rare
  word: “Wiktionary marks every meaning of this word as rare or old.”
- The newest word's Listening card is read as a word starts, in `apps/editor/src/lib/anki/`. With no words yet,
  or if the read fails, Listening starts checked.
- `AGENTS.md`'s rule about writes says that Add to deck may also suspend some of the word's cards.
- `/he/cards/` says that the learner can leave out a card, and how to suspend a card type for words already in
  the deck: search Browse for `card:Listening`, select them all, and choose Cards › Toggle Suspend.
- Tests:
  - in pytest, the suspension, the refusals, one Undo, and that nothing changes `scm`;
  - component tests for a rare word, a rare word before an ordinary one, and Listening off for the last word;
  - screenshots of the review step, at a phone's width too.

## PR 2: Turn a word's cards on and off later

- Opening a word from the deck reads which of its cards are suspended.
- The save bar shows the checkboxes while editing, before the review, because the review can't open until
  something has changed. A changed checkbox counts as a change.
- `save_note` takes the cards to suspend and the cards to bring back. A save may then change cards and no
  field, which it refuses today.
- A save that makes a new card, such as Listening once a word gets niqqud, offers that card's checkbox as an
  add does.
- `AGENTS.md`'s rule covers Save changes too.
- Tests: turning Writing on for a word added without it, a card suspended in Anki that a save leaves alone,
  and a word that changed in Anki since it was opened.

## Verification

- `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and `just lint && just check && just test`, and the
  save bar's screenshot spec.
- In `just sandbox-anki`, add a word without Listening. Anki's Browse shows that card suspended, the next word
  starts with Listening unchecked, and one Undo removes the word.

## Open

- **Open:** a learner who turns Listening off and imports a shared deck. The sender's words arrive with
  Listening on, and one of them may be the newest word, which turns Listening back on for the next word they
  add. My partner would meet this each time I send my deck.
- **Open:** whether Writing should also remember being turned off, for a learner who never wants to type
  Hebrew. The newest word can't say whether the learner unchecked Writing or it started that way.
