# Choose which cards a word makes, for the whole deck and per word

## Context

Every word makes a Reading, a Writing and a Listening card. Not every learner wants all three, and not
every word deserves them:

- Some learners won't want Listening at all, and some never want to type Hebrew.
- Writing is the most work, and it is wasted on a word the learner will never say. The cards I failed most
  in my old Spanish deck were literary words like *piafar* (`spanish-addon.md`).

The first is a choice for the whole deck, made once. The second is a choice per word. `spanish-addon.md`
already decides that Writing is a choice per word. Hebrew needs the same thing, so it is built here first.

### What was established

Tried in throwaway collections, 2026-12-26 and 2026-12-27:

- **Suspending a card leaves it out cleanly.** It asks for no full sync, the card stays suspended through
  later saves, and one Undo takes back both the word and the suspension. Suspending 300 at once is one Undo
  too.
- **A deleted card comes back** the next time the word is saved.
- **A field that hides a card asks for a full sync** when it is added to the note type. Filling it in after
  the card exists leaves an empty card behind.
- **A suspension doesn't travel with a shared deck.** Exported without scheduling, as `/he/sharing/` says to,
  every card arrives unsuspended.
- **Anki's own config can hold the setting.** Writing it with `set_config` marks it to sync, asks for no full
  sync, and leaves the learner's Undo as it was. Importing a shared deck doesn't change it.
- **Few words are rare.** Wiktionary labels every meaning old or seldom said for 417 of its 11,595 nouns,
  verbs, adjectives and adverbs, by the rule in `packages/card/src/meanings/rare-senses.ts`.

## Decisions

- **Settings turns Writing and Listening on or off for the whole deck**, in a “Cards” section of
  `Settings.svelte`, just above “Study time”, because the cards a word makes decide how many words fit in
  that time. A setting takes effect when it is changed, with no button that saves them all. Both start on.
  *Rejected: starting Listening as it was on the newest word, because an imported deck could turn it back on,
  and because the newest word can't say why its Writing card is off.*
- **Every word gets a Reading card**, and Settings says so. *Rejected: a setting for Reading too. It would look
  more consistent, but it needs a rule that some card stays on.*
- **The review step has a checkbox for each of the two that Settings has on.** One that is off there isn't
  mentioned, so a learner who turned Listening off never reads about it again. The checkboxes take the place of
  the sentence that names the cards, and two presses of Cmd+Enter still add a word.
- **A variant has no checkbox and no setting**, because the learner already chose it by filling it in.
- **Writing starts unchecked when Wiktionary labels every meaning of the picked entry old or seldom said**, and
  the review says why. Rare meanings already start unchecked by the same rule. Any other checkbox starts
  checked, whatever the last word had.
- **Where the deck already has a word for the same English, the review says so beside the Writing checkbox**, which stays
  checked. A learner who says למה may only need to understand מדוע, and leaving out its Writing card saves review time.
  *Rejected: starting it unchecked for a formal word, because Wiktionary doesn't label מדוע as one.*
- **A card left out is made and suspended**, by a setting or a checkbox alike. The learner can turn it on
  later, here or in Anki. *Rejected: a field that hides the card, because of the full sync and the empty
  cards. Rejected: deleting the card, because it comes back.*
- **A setting covers new cards, and a button beside it offers to change the ones already in the deck**, saying
  how many. *Rejected: changing them all at once with the setting, because it could wake or suspend cards the
  learner had chosen one at a time. Rejected: new words only, because Listening would still come up the next
  day and the setting would seem broken.*
  - While a type is off, the button shows whenever the deck has cards of that type still on. So it is there
    again after my partner imports my deck, whose cards arrive on.
  - Turning a type on offers the reverse, until the learner leaves Settings. Anki can't say why a card is
    suspended, so this also wakes cards left out one at a time, and the button's text says so. It skips words
    tagged `leech`, which Anki suspended itself.
- **The page sends the names of the cards to suspend, and `writes.py` suspends only cards of that word.** The
  page sends what the review showed, so a setting that synced in meanwhile changes nothing the learner agreed
  to. It joins the add's Undo.
- **A save changes only the cards whose checkbox the learner changed**, so it never wakes a card they suspended
  in Anki for another reason.

## PR 1: Turn Writing or Listening off for new words

- Settings gains the two checkboxes, and the add-on a request that reads them and one that saves them in Anki's
  config. With nothing saved, both are on.
- `add_note` in `writes.py` takes the card types to suspend, and refuses Reading or a name the note type lacks.
  `save_note` takes them too, for a card that the save itself makes. The cases go in
  `tests/contract/page-writes.json`.
- “Study time” says “Most words make three cards”, which must follow the two checkboxes.
- The review names only the cards that will be on.
- With Listening off, the Audio box says nothing of a Listening card.
- `AGENTS.md`'s rules say that Settings saves the learner's choice in Anki's config, and that Add to deck and
  Save changes may suspend a card they make.
- `/he/cards/` says that the learner can turn off Writing or Listening in Settings.
- Tests:
  - in pytest, the suspension, the refusals, one Undo, and that nothing changes `scm`;
  - component tests for each setting off, and for a save that makes a card of a type that is off;
  - screenshots of Settings and the review step, at a phone's width too.

## PR 2: Offer to change the cards already in the deck

- The button in Settings, and a request in `writes.py` that suspends or wakes every card of one type. It
  reaches only our note type, and one Undo takes it back.
- The add-on counts the cards, so the page needs no new read of Anki.
- `AGENTS.md`'s rule covers this button too. So does `/he/privacy/`, which says that only “Add to deck” and
  “Save changes” change the deck.
- Tests: the count and what changes, a word tagged `leech`, a card of another note type left alone, and one
  Undo.

## PR 3: Leave out a card when adding a word

- `SaveReview.svelte` shows a checkbox for Writing and Listening where Settings has them on and the word makes
  them, and what Writing says for a rare word: “Wiktionary marks every meaning of this word as rare or old.”
- The same place says when the deck already has a word for the English: “You already have a word for “why”: למה. If you
  only need to understand מדוע, leave out its Writing card.” It uses the editor's `sameMeaningSearch`, and shows only for
  a new word. The two words still name each other, as `tell-same-english-words-apart.md` decides, because מדוע stays a
  right answer to “why”.
- `/he/cards/` says that the learner can leave out a card.
- Tests: component tests for a rare word, a rare word before an ordinary one, a word whose English the deck
  has, and a type that is off in Settings; and screenshots of the review step.

## PR 4: Turn a word's cards on and off later

- Opening a word from the deck reads which of its cards are suspended.
- The save bar shows the checkboxes while editing, before the review, because the review can't open until
  something has changed. A changed checkbox counts as a change.
- `save_note` takes the cards to bring back too. A save may then change cards and no field, which it refuses
  today.
- A save that makes a new card, such as Listening once a word gets niqqud, offers that card's checkbox as an
  add does.
- `AGENTS.md`'s rule covers waking a card with Save changes.
- Tests: turning Writing on for a word added without it, a card suspended in Anki that a save leaves alone,
  and a word that changed in Anki since it was opened.

## Verification

- `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and `just lint && just check && just test`, and the
  screenshot specs of Settings and the save bar.
- In `just sandbox-anki`, turn Listening off and add a word. Anki's Browse shows that card suspended, the review
  doesn't mention Listening, and one Undo removes the word. Then change the cards already in the deck, and one
  Undo brings them back.
