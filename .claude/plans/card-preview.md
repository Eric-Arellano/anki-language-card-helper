# Preview a word's cards before adding it

## Context

The editor shows fields, but what a learner studies is cards, and a newcomer can't picture one
from the fields. The review step names the cards a word makes, from `cardsMadeBy` in
`packages/anki/src/card-types.ts`. This plan shows them there, and again once the word is added.

My partner didn't see at first that one word makes several cards. I opened Anki's Browse to show him what
he had just made.

- The sandbox already has Anki render our cards for the card screenshots, in
  `apps/addon/src/hebrew_editor_dev/sandbox/cards.py`. It fills in the type-answer box and the play
  buttons, which Anki's renderer leaves to the reviewer.
- Anki 26.9's `Note.ephemeral_card` renders a card from a note that was never added, as Anki's
  card layout screen does.
- AnkiConnect has no action that renders a note it doesn't hold, so this needs the add-on.

## Decisions

- **Anki renders the preview**, from the fields the editor would save, through `ephemeral_card`
  on a note it never adds.
  *Rejected: rendering the templates in the browser, because Anki's template language
  (conditionals, `type:`, `tts`, filters) would be written again and drift from Anki's, and a
  learner's customized template would preview wrong.*
- **One renderer serves the preview and the card screenshots.** `sandbox/cards.py`'s rendering
  moves out of `sandbox/` into the add-on, taking a `Collection` and a note, per
  `.claude/rules/python.md`. The card screenshots then test what the preview shows.
- **The preview writes nothing.** It joins the add-on's contract, `api.py`, as one more
  read. It stores no attachment either, since a draft's media reaches Anki only when it is added
  (`SaveBar.svelte`). The page swaps each new attachment's name in the rendered card for the file
  it holds.
- **The cards also show once the word is added**, in a fold: “See the four cards you made”. Anki then holds
  the note, so it renders that. For the learner's first word the fold starts open, and says that Anki
  shows one of the cards today and the others on later days.
  *Rejected: a link that opens Anki's Browse, because its table is a lot for a newcomer to face.*
- **The first word has no preview before it is added.** Anki can't make even an unsaved note without the
  note type, which that word's add creates (`set_up.py` in the add-on), and a preview writes nothing. The
  cards show right after instead.
- **The cards previewed are the ones the review step names**, from `cardsMadeBy`, so the list
  and the preview can't disagree.
  `choose-cards-per-word.md` gives Writing and Listening checkboxes there, for the learner to leave a card
  out.
- **The review step shows one card at a time**, with a tab per card named as the list names it,
  and the front beside the back. In a narrow window, the back goes under the front.
  *Rejected: every card at once, because three to five cards, front and back, don't fit the save
  bar.*
- **A card renders in a frame where scripts don't run**, since fields hold the learner's own HTML.
  The page wires up the play buttons itself. A button plays the recording, or the computer voice
  the way `ListenButton.svelte` does.
- **A Writing card's back shows the answer typed correctly**, since there's nothing typed yet
  to compare.

## PR 1: Anki renders a word's cards without adding it

- The renderer moves out of `sandbox/`. A request takes the fields as an add does, and answers
  with each named card's front and back and the note type's Styling. The add-on serves it over
  the bridge, and the sandbox over HTTP.
- Tests: an unsaved note renders the way the same note renders once added, and a preview leaves
  the collection's notes, cards and media folder as they were.

## PR 2: The review step shows the cards

- The tabs and frames in the review step (`SaveReview.svelte`), for a new word and for an edit,
  below an edit's changes.
- Tests: a component test that previews a real fixture's fields with a new image, and screenshots
  of a noun, a verb, and a word with a variant.

## PR 3: Show the cards of a word just added

- `SaveOutcome.svelte` shows the fold beside “Added to the deck.”, with PR 2's tabs and frames. The request takes the
  note's ID in place of fields. It isn't shown after saving an edit, which the learner has seen before.
- A card that is off, by a setting or a checkbox, isn't among them.
- The step “Add the word to your deck” on `/he/adding-words/` shows these cards, with a picture from `pnpm showcase`.
- Tests: a first word, a later one, and a word with a variant, with screenshots of each.

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test`, and
  CI's Screenshots job.
- In the add-on, preview כלב with a pasted image and no recording. Its Listening card plays the
  computer voice, and Anki's media folder gains nothing until Add to deck.
