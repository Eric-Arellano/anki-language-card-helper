# Preview a word's cards before adding it

## Context

The editor shows fields, but what a learner studies is cards, and a newcomer can't picture one
from the fields. The review step names the cards a word makes, from `cardsMadeBy` in
`packages/anki/src/card-types.ts`. This plan shows the cards there.

My partner didn't see at first that one word makes several cards. I opened Anki's Browse to show him what
he had just made.

The cards are also how a learner reviews a ready-made word set, in `ready-made-word-sets.md`. A row of the set unfolds to
show them, so the request, the tabs and the frames here have to work for a word that isn't in the form.

- The add-on already answers `POST /api/anki/card-preview`, in `card_preview.py`. It takes the fields, as an add does, and
  the names of the card types to show. It answers with each card's front and back, and one `css` for all of them: the
  reviewer's own rules, then the note type's Styling. Nothing in the page asks for it yet.
- A side is the HTML inside the card. `card_page` in `apps/addon/src/hebrew_editor_dev/sandbox/cards.py` shows what goes
  around it, such as the `card` and `card1` classes on `body`.
- The names of pictures come percent-encoded in `src`, as the reviewer has them, so the page decodes a name before it
  looks for the attachment. A play button for the computer voice holds what to say in `data-says`, and one for a recording
  has no `data-says`.

## Decisions

- **Anki renders the preview**, from the fields the editor would save, through `ephemeral_card`
  on a note it never adds.
  *Rejected: rendering the templates in the browser, because Anki's template language
  (conditionals, `type:`, `tts`, filters) would be written again and drift from Anki's, and a
  learner's customized template would preview wrong.*
- **One renderer serves the preview and the card screenshots**, `card_renderer.py` in the add-on, so the card screenshots
  test what the preview shows.
- **The preview writes nothing.** It stores no attachment either, since a draft's media reaches Anki only when it is added
  (`SaveBar.svelte`). The page swaps each new attachment's name in the rendered card for the file
  it holds.
- **The preview shows the templates as the add would leave them**, since adding a word first updates a template that nobody
  edited.
- **Even the first word has a preview**, though the learner's Anki has no note type until that word is added, and a
  preview writes nothing. The add-on renders it in a throwaway collection, set up by `set_up.py`, and deletes it afterward.
  Once the learner has the note type, theirs renders every preview, with any template they changed.
  *Rejected: no preview until the first word is added, because a newcomer is who needs one most, and a ready-made set is
  reviewed before Anki has anything.*
- **For a first word, the review also says when the cards will come up**: “Anki will show you one of these cards today, and
  the others on later days.”
- *Rejected: showing the cards again once the word is added, because the review has just shown them. Rejected: a link that
  opens Anki's Browse, because its table is a lot for a newcomer to face.*
- **The cards previewed are the ones the review step names**, from `cardsMadeBy`, so the list
  and the preview can't disagree.
  That list is one line, which opens into checkboxes for Writing and Listening, in `CardsToMake.svelte`. The preview goes
  under it.
- **The review step shows one card at a time**, with a tab per card named as the list names it,
  and the front beside the back. In a narrow window, the back goes under the front.
  *Rejected: every card at once, because three to five cards, front and back, don't fit the save
  bar.*
- **A card renders in a frame where scripts don't run**, since fields hold the learner's own HTML.
  The page wires up the play buttons itself. A button plays the recording, or the computer voice
  the way `ListenButton.svelte` does.
- **A Writing card's back shows the answer typed correctly**, since there's nothing typed yet
  to compare.

## PR 1: The review step shows the cards

- The page's request goes in `api/anki/cards.ts`.
- The tabs and frames are a component of their own, which takes fields and attachments, so that a set's row can use it. The
  review step (`SaveReview.svelte`) shows it for a new word and for an edit, below an edit's changes.
- A card that is off, by a setting or a checkbox, has no tab.
- The step “Add the word to your deck” on `/he/adding-words/` shows the review with its cards, from `pnpm showcase`.
- Tests: a component test that previews a real fixture's fields with a new image, one for the line that only a first word
  has, and screenshots of a noun, a verb, a word with a tricky form, and a first word.

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test`, and
  CI's Screenshots job.
- In the add-on, preview כלב with a pasted image and no recording. Its Listening card plays the
  computer voice, and Anki's media folder gains nothing until Add to deck.
- In `just sandbox-anki`, which starts empty, preview a first word and then cancel. Anki still has no “Hebrew” deck or note
  type.
