# A learner's first word sets up Anki, and later ones keep it current

## Context

Setting up Anki is overwhelming, and this deck needs more than most: a note type, a `Hebrew` deck
with a `Hebrew::Writing` subdeck, a Deck Override on each card type, presets, and FSRS. The
README does it by importing `starter-deck/Hebrew.apkg` and then working through Anki's settings by
hand.

After setup, the copies drift. My templates and Styling reach nobody else on their own, though the
code depends on them:
- `note-type.ts` says that changing what an `Answer` holds means changing the Styling's
  `.what-to-type`;
- Writing grades `{{type:Answer}}` against what the app composes.

The add-on runs inside Anki and already adds and saves words, so it can do all of
this itself. The starter deck then has no job left:
- the site's home page lets a visitor try the cards without Anki;
- its `Hebrew Writing` preset is identical to Anki's default in every setting;
- its three samples are words the learner didn't choose, and would have to delete.

My own deck isn't a substitute, and I won't publish it. Its pictures and recordings aren't mine to
publish, and each learner wants different words. My partner is the one exception: I send him my full
deck, media included, again and again, while he adds words of his own. `/he/sharing/` is for him.

### What was established

Tried in throwaway collections on `anki` 26.9.5, 2026-12-24:

- **Code can build everything the starter deck brings**, from the snapshot in
  `packages/anki/src/note-type/`: the note type, both decks, their presets and each Deck Override.
  A word added afterwards puts its cards in the right decks.
- **None of it asks for a full sync.** The collection's schema time (`scm`) stays the same through
  creating the note type, changing a template, the Styling or an override, and turning FSRS on.
  Adding, removing or reordering a field or card type on an existing note type does change it.
  Renaming one doesn't.
- **Resharing carries a rename to him too**, along with a new description, a collapsed field and the
  deck's description. A field added or reordered after his first import reaches him as a second note
  type, `Hebrew+`, unless he turns on Anki's option to merge note types.
- **Resharing my deck works when his first import comes before his first word.** The import brings my
  note type, IDs included, so each later one merges. Tried with my real deck, 2026-12-24: he imported
  it, added a word, I added a word and changed the Styling, and he imported again. He had one note
  type, my new word, my new Styling and his own word.
  - If he makes a word first, his Anki has a note type of its own, and my deck arrives as a second
    one, `Hebrew+`, which the app can't see.
  - With presets included on both sides, the first import brings mine, and a later one leaves his
    changes to them alone.
- **`col.models.add_dict` creates the note type, and Undo takes it back** along with the deck and the
  word.
- **An import that carries a newer note type breaks the Deck Overrides.** They then name the
  sender's decks, which don't exist here, and every card of a new word lands in Default. The
  README's setup has this problem today, each time I change a template and share my deck again.
- **One `update_dict` repairs the overrides and updates the templates**, and
  `merge_undo_entries` folds it into the add's own Undo.
- **FSRS is off in a new collection**, where the `fsrs` config key is unset. It is one switch for
  every deck.
- **Recall is harder than recognition at every interval.** Of my reviews a day or more apart,
  Writing passed 69–79% of the time and Reading 89–100%. FSRS parameters fitted to my own
  Writing reviews barely beat Anki's defaults (log loss 0.512 against 0.520), so what a subdeck
  is worth lies in its settings.

## Decisions

- **There is no setup step.** The learner opens the card helper, makes a word, and clicks Add to
  deck. That click creates whatever Anki lacks, then adds the word. The review line above the button
  says so.
  - *Rejected: a "Set up Anki" button, because it asks a newcomer about things they don't know yet,
    before they have seen the app do anything.*
  - *Rejected: setting up when the window opens, because looking shouldn't change a collection.*
  - *Rejected: sample words, because the learner has to delete them, and because the first-run
    prompt in `learner-onboarding.md` would have to tell them from the learner's own.*
- **One function sets up and keeps current**, `set_up.py` in the add-on, run by every add and every
  save before they write. Each part does nothing when there is nothing to do, so a click that fails
  halfway is finished by the next one. A save needs it too, since it can make a variant's card.
- **Untouched templates update with the next add or save, unannounced.** The word the app composes
  and the card that shows it then always come from the same version. *Rejected: a notice with an
  Update button, because it asks a learner to decide about something they may not understand, and I
  would write what changed for every release.*
- **A template that matches no recorded version is left alone.** That protects my own edits, since I
  edit templates in Anki and my Anki runs the add-on from my checkout. `versions.json` already
  records every version, so it costs a lookup. Nothing tells a learner who customized a template
  that theirs is behind. *Rejected: a diff and a choice for them, until such a learner exists.*
- **Anki is where I edit templates; the repo is where they're recorded.** `pnpm snapshot-note-type`
  still copies them from my Anki.
- **The add-on reads the whole note type from its generated `note-type.json`**, which holds
  each field as Anki's editor shows it, and grows to hold the templates, the Styling and their
  versions.
  `note-type.test.ts` writes it and fails when it is stale, so a template changed without it can't
  land. That takes over from `tests/test_starter_deck.py`.
- **The app does nothing special for sharing.** Setup gives each learner a note type of their own. My
  partner imports my deck before his first word, and his add then finds the note type there.
  *Rejected: giving every learner my collection's IDs, because it needs a deprecated Anki call for
  the sake of learners who each set up alone and then swap decks.*
- **Learners get my two decks with my settings.** Everything else stays at Anki's defaults:

  | Deck                 | Preset              | Retention | New cards a day | Bury siblings |
  | -------------------- | ------------------- | --------- | --------------- | ------------- |
  | `Hebrew`             | `Hebrew`            | 90%       | 20              | new, review   |
  | `Hebrew::Writing`    | `Hebrew Writing`    | 85%       | 4               | new, review   |

  With FSRS on, 85% makes the gaps between reviews about 1.9 times as long as 90% does. Burying
  siblings gives a new word one card on its first day, Reading, and the others on later days.
  *Rejected: one deck, because retention and the daily limit belong to a deck, and recall needs its
  own.*
- **A deck gets its preset only when the add-on creates it.** A learner's own `Hebrew` deck keeps
  its options, and their words go in it.
- **An override is repaired only when it names no deck that exists.** One that names another deck
  was chosen, as mine were.
- **FSRS is turned on only when the `fsrs` key is unset and the collection has no reviews.** There
  is then no schedule to disturb. Anyone else keeps their setting, and the app says nothing about
  it.
- **A field or card type added later is never automated**, because Anki then asks for a full sync.

### When Anki isn't as the app expects

| Anki holds                                        | What the learner sees                                       |
| ------------------------------------------------- | ----------------------------------------------------------- |
| No note type of ours, with or without the deck    | Nothing until the review line                               |
| Our note type with no words, and no deck          | The same: the deck was deleted, so the add makes it again   |
| Our note type with words, and no deck             | Today's message: the deck was renamed, so rename it back    |
| Our note type under another name                  | The add refuses, and says to rename it back                 |
| Someone else's note type named `Hebrew`           | A message that asks them to rename theirs                   |
| Our note type with a field renamed                | Today's message                                             |

The page can't see a renamed note type, because its reads go by name. The add-on knows it by its
fields, and the draft survives the refusal.

## PR 1: The first word sets up Anki

- The larger `note-type.json`.
- `set_up.py`, taking a `Collection`: the note type, the decks with their presets, overrides and
  `DECK_DESCRIPTION`, and FSRS. `writes.add_note` calls it, and passes on what it changed, so Anki's deck list shows the new
  deck at once.
- The page stops treating a missing note type as a problem, as the table above has it.
  `checkAnkiSetup` no longer mentions a starter deck.
- The review line, on the first word: “This is your first word, so Anki will also make a deck named
  “Hebrew”.” With a `Hebrew` deck already there: “This word will go in the “Hebrew” deck you already
  have.”
- `just sandbox-anki` starts on an empty collection, as a learner does.
- `AGENTS.md`'s first hard rule says that in the add-on, Add to deck and Save changes also set Anki
  up, and names `set_up.py`.
- Tests, in pytest:
  - an empty collection, one with a `Hebrew` deck of the learner's own, and each row of the table;
  - FSRS with no reviews, with reviews, and already chosen;
  - a second run changes nothing, and none of it changes `scm`;
  - Undo after the first word leaves the collection as it was.

## PR 2: Later words keep Anki current

- `set_up.py` also updates each template and the Styling when they match an older version in
  `versions.json`, and repairs the overrides. `writes.save_note` calls it too. Its change joins the
  add's or save's Undo.
- The hash matches `hashPart` in `packages/anki/src/note-type-snapshot.ts`, line endings included. A
  test compares the two on the snapshot's own files. That file's comments name the editor as the
  reader of the versions, which is now the add-on.
- `/he/sharing/` says to import the deck before making a first word, and to include presets on both
  sides: “Include deck presets” when exporting, and “Import any deck presets” when importing.
- Tests: a part that is current, behind and customized; an import with a newer note type, then an
  add whose cards land in the right decks; and an override that names another deck, left alone.

## PR 3: Delete the starter deck

- The sandbox sets itself up with `set_up.py`, so every test and screenshot runs on what a learner
  gets. It then seeds the three samples from a `notesInfo` fixture, read from the starter deck
  before it goes. They keep their note IDs, which the cases in `tests/contract/` and the scenarios
  name.
- Gone: `starter-deck/`, `just rebuild-starter-deck`, `sandbox/starter_deck.py` and
  `tests/test_starter_deck.py`.
- `just anki-screens` runs on the same samples. Its pictures change with the presets, so retake
  them, and correct `/he/studying/`: a new word brings one card a day, and Writing has a limit of
  its own.
- The home page drops “Study sample cards”.
- The README drops "Set up Anki".
- *Rejected: keeping `Hebrew.apkg` as a test fixture, because it would be a second copy of the
  templates to keep in step.*

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test` and
  CI's Screenshots job for each PR.
- In `just sandbox-anki`, from an empty collection:
  1. Add a word. The `Hebrew` deck appears in the deck list with its subdeck, no dialog opens, and
     each preset holds the settings above.
  2. Study it. Only its Reading card comes up that day.
  3. Put an older version of a template in by hand, and add a word. The template is current again.
  4. Edit a template by hand, and add a word. The edit is still there.
- In an empty collection, import my real deck, add a word, then import a newer export of my deck. It
  still holds one note type, `Hebrew`, and the next word's cards land in the right decks.
- On a profile that syncs to a throwaway AnkiWeb account, the first word syncs with no question
  about uploading or downloading.

## Open

- **Open:** how a new field or card type reaches learners. Anki asks for a full sync when one is
  added, and the app refuses to save while the fields disagree, so a release that needs one stops
  every learner until they add it. It also stops my partner's reshares from merging: after I add a
  field, my deck arrives as `Hebrew+`. Decide with the first change that needs one, starting with
  whether Anki's option to merge note types on import handles it.
