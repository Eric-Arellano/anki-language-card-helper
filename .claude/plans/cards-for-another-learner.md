# The deck's names and fields make sense to another learner

## Context

My partner is about to study this deck, and I built its cards for myself. The repo and the starter
deck now put the answer before the pictures, say what to do on each front, order and describe the
fields for someone new, and link the deck to the site's page on studying. My own Anki has none of it
yet.

What is left to change is a name. “Production” is a linguist's word, and the hint for that card has
three names: `Production context` in Anki, “Hint for remembering the Hebrew” in the card helper, and
“recall hint” on the site.

### What reaches my partner by resharing

Tried in throwaway collections, exporting the deck a second time after each change:

- Renaming a field or card type, and changing a description, a collapsed field, the Styling, or the
  deck's description, all arrive in his `Hebrew` note type. None asks for a full sync.
- Adding or reordering a field, or reordering the card types, asks me for a full sync. It then
  reaches him as a second note type, `Hebrew+`, unless he turns on Anki's option to merge note
  types.

So my Anki needs the repo's field order before his first import.

## Decisions

- **Production becomes Writing**, everywhere. Reading, Writing, and Listening is a set any language
  student knows. *Rejected: Recall, which covers the variants too but doesn't pair with the others.*
- **The hints are “Writing hint” and “Reading hint”** in Anki, the card helper, and the site, each
  named for the card that shows it.
- **Forms are spelled out**, as “masculine plural” rather than “m.pl”. The card helper and the starter
  deck do so already. An older word opens with its forms filled in, and keeps its abbreviations until
  one of its forms changes, so only the script brings every word along.
- **`FIELDS` in `packages/anki/src/note-type.ts` records how Anki's editor shows each field**: its
  order, direction, description and whether it is collapsed. The deck's description is
  `DECK_DESCRIPTION` in the add-on's `note_type.py`. `just rebuild-starter-deck` writes both into the
  starter deck, and only the script brings them to my Anki.
- **These changes start in the repo, and one script brings my Anki up to date.** That reverses the
  usual direction, where I edit in Anki and snapshot, because there is too much to paste by hand. I
  run the script myself, in Anki's debug console. It isn't committed, since it runs once.
- **Until I run it, nobody runs `pnpm snapshot-note-type` or edits a template in my Anki.** My Anki
  still has the older templates and Styling, so a snapshot would copy them back over the repo's. A
  change to a template is made in `packages/anki/src/note-type/`, with its hash appended to
  `versions.json` by `recordVersions`, and then `just rebuild-starter-deck`.
- **This doesn't wait for “Read a verb's past aloud too”** (`text-to-speech-fallback.md`), which
  edits some of the same templates. Whichever lands second rebases, and rebuilds the starter deck.

## PR 1: Rename Production to Writing

- The card type, the `Hebrew::Writing` subdeck, the `Hebrew Writing` preset, and both hint fields.
  `Answer`'s description names the card too. `just rebuild-starter-deck` refuses a field or card type
  whose name differs from the repo's, so rename them in the starter deck first.
- The card helper's labels and messages, Claude's prompts, the site with its pictures, the README,
  and the other plans.
- The script, in the PR's description. It brings my Anki the repo's templates, Styling, fields and
  deck description, with the new names. It also spells out the labels in the `Forms` of words I
  already have, as `ABBREVIATIONS` in `parts-of-speech/forms.ts` pairs them.
- `note-type/README.md` no longer says to hold off on a snapshot.
- It merges only when I'm ready to run the script, because the card helper won't save a word while
  its field names differ from Anki's.

## Bringing my Anki up to date

On the day PR 1 merges, and before my partner's first import:

1. Sync the phone, and then the computer, so no review is lost.
2. Make a backup, and run the script.
3. Sync, and choose to upload. On the phone, choose to download.
4. Run `just install-addon`, and then `pnpm snapshot-note-type`, which should find nothing changed.
5. Export the deck for my partner.

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test`, and
  `pnpm test:screenshots` for the PR.
- Run the script on a throwaway collection holding my words. Every word keeps its cards and their
  scheduling, new words land in the right decks, and a second run changes nothing.
- In that collection, open a word in Anki's editor at its default size. The fields are in the repo's
  order, the last seven are collapsed, and no description is cut off.
