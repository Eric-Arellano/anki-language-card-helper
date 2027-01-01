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
  later saves, and one Undo takes back both the word and the suspension.
- **A deleted card comes back** the next time the word is saved.
- **A field that hides a card asks for a full sync** when it is added to the note type. Filling it in after
  the card exists leaves an empty card behind.
- **Anki's own config can hold the setting.** Writing it with `set_config` marks it to sync, asks for no full
  sync, and leaves the learner's Undo as it was. Importing a shared deck doesn't change it.
- **Few words are rare.** Wiktionary labels every meaning old or seldom said for 417 of its 11,595 nouns,
  verbs, adjectives and adverbs, by the rule in `packages/card/src/meanings/rare-senses.ts`.

## Decisions

- **Settings turns Writing and Listening on or off for new words**, in `CardTypeSettings.svelte`. The add-on's
  `card_types.py` keeps those that are off in Anki's config, and the page holds them as `cardTypesOff`. Both start on.
  *Rejected: starting Listening as it was on the newest word, because an imported deck could turn it back on,
  and because the newest word can't say why its Writing card is off.*
- **Every word gets a Reading card**, and Settings says so. *Rejected: a setting for Reading too. It would look
  more consistent, but it needs a rule that some card stays on.*
- **The review names a word's cards in one line, which opens into checkboxes**, in `CardsToMake.svelte`. It opens when the
  learner clicks “Change”, and by itself when there is a reason to leave out the Writing card. Two presses of Cmd+Enter still
  add a word. On 2026-12-31, 3 of my deck's 115 words had shared their English with an earlier word, and none was rare, so nearly
  every word keeps the one line. *Rejected: checkboxes on every word, because a newcomer can't choose between cards they
  haven't seen, and by the hundredth word they are noise. Rejected: a tile that explains each card, because it is taller, and the
  tabs of `card-preview.md` will name each card again.*
- **Only a card that Settings has on gets a checkbox.** One that is off there isn't mentioned, so a learner who turned
  Listening off never reads about it again.
- **A choice belongs to one word.** Another word typed over it starts from its own, in `card-choice.svelte.ts`.
- **A tricky form has no checkbox and no setting**, because the learner already chose it by filling it in.
- **Writing starts unchecked when Wiktionary labels every meaning of the picked entry old or seldom said**, and
  the review says why. Rare meanings already start unchecked by the same rule. Any other checkbox starts checked.
- **Where the deck already has a word for the same English, the review says so beside the Writing checkbox**, which stays
  checked. A learner who says למה may only need to understand מדוע, and leaving out its Writing card saves review time.
  *Rejected: starting it unchecked for a formal word, because Wiktionary doesn't label מדוע as one.*
- **A card left out is made and suspended**, by a setting or a checkbox alike. The learner can turn it on
  later, here or in Anki. *Rejected: a field that hides the card, because of the full sync and the empty
  cards. Rejected: deleting the card, because it comes back.*
- **A setting covers new words, and a button beside it changes the cards already in the deck.** Turning a type on
  offers to turn on every card of that type, including ones left out of a word with a checkbox. Anki can't say why a
  card is suspended, so the text beside the button says that cards the learner suspended will come back.
- **The page sends the card types to suspend, as `cardTypesToSuspend`, and `writes.py` suspends only cards of that
  word.** `card-choice.svelte.ts` works them out beside the cards the review names, so a setting that synced in meanwhile
  changes nothing the learner agreed to. The suspension joins the add's Undo.
- **A save changes only the cards whose checkbox the learner changed**, so it never wakes a card they suspended
  in Anki for another reason.

## PR 1: Turn a word's cards on and off later

- Opening a word from the deck reads which of its cards are suspended.
- The save bar shows the line of cards, with “Change”, while editing and before the review, because the review can't open until
  something has changed. A changed checkbox counts as a change. Today `createCardChoice` offers nothing for a saved word.
- `save_note` takes the cards to bring back too, and suspends a card the word already had, where today it
  suspends only those the save makes. A save may then change cards and no field, which it refuses today.
- A save that makes a new card, such as Listening once a word gets niqqud, offers that card's checkbox as an
  add does.
- `/he/study-settings/` says how to bring back a card left out, in “Leave out a card for one word”.
- Tests: turning Writing on for a word added without it, a card suspended in Anki that a save leaves alone,
  and a word that changed in Anki since it was opened.

## Verification

- `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and `just lint && just check && just test`, and the
  screenshot specs of Settings and the save bar.
- In `just sandbox-anki`, add a word without its Writing card, and then turn that card on from the saved word. Anki's
  Browse shows each change, and one Undo takes it back.
