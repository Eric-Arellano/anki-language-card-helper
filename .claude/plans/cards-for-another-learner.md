# The deck's names and fields make sense to another learner

## Context

My partner is about to study this deck, and I built its cards for myself. The card templates and the
Styling now put the answer before the pictures and say what to do on each front, but only in the
repo and the starter deck. What is left is what he reads around the cards:

- **Anki shows a field's description on one line and cuts off the rest**, at about 80 characters in
  my window. `Answer`'s has 152. Others use jargon, five fields have none, and none says whether the
  field is optional.
- **“Production” is a linguist's word**, and the hint for that card has three names: `Production
  context` in Anki, “Hint for remembering the Hebrew” in the card helper, and “recall hint” on the
  site.

### What reaches my partner by resharing

Tried in throwaway collections, exporting the deck a second time after each change:

- Renaming a field or card type, and changing a description, a collapsed field, the Styling, or the
  deck's description, all arrive in his `Hebrew` note type. None asks for a full sync.
- Adding or reordering a field, or reordering the card types, asks me for a full sync. It then
  reaches him as a second note type, `Hebrew+`, unless he turns on Anki's option to merge note
  types.

So the field order has to be settled before his first import.

## Decisions

- **Production becomes Writing**, everywhere. Reading, Writing, and Listening is a set any language
  student knows. *Rejected: Recall, which covers the variants too but doesn't pair with the others.*
- **The hints are “Writing hint” and “Reading hint”** in Anki, the card helper, and the site, each
  named for the card that shows it.
- **Forms are spelled out**, as “masculine plural” rather than “m.pl”.
- **In Anki's editor, the fields a person edits come first.** The seven that the card helper fills
  in go last, collapsed.
- **A description fits in 55 characters, and an optional field's starts with “Optional.”**, as
  Audio's help in the card helper does. A description that doesn't say so is for a field the card
  helper requires or fills in. An image counts as optional here, though the card helper has the
  learner tick “No image for this word” to skip one.
  *Rejected: “optional” in the field's name, because the templates and the code use the name.*

  | Field            | Description                                            |
  | ---------------- | ------------------------------------------------------ |
  | Word             | Without niqqud. For a verb, the infinitive.            |
  | Word pointed     | The same word with niqqud, like כֶּלֶב                    |
  | Meanings         | In English, like “dog”                                 |
  | Writing hint     | Optional. Tells apart Hebrew words that share English  |
  | Reading hint     | Optional. A Hebrew phrase, if the spelling is unclear  |
  | Images           | Optional. Paste a picture of the word.                 |
  | Audio            | Optional. If blank, Anki reads the word aloud.         |
  | Examples         | Optional. A Hebrew sentence, then its English.         |
  | Notes            | Optional. Shows only with the answer.                  |
  | Variant 1 prompt | Optional. An unusual form, like “good tables”          |
  | Variant 1 answer | Optional. That form with niqqud. Blank means no card.  |
  | Variant 2 prompt | Optional. A second unusual form, in English            |
  | Variant 2 answer | Optional. That form with niqqud. Blank means no card.  |
  | Answer           | What you type on the Writing card, like כלב טוב         |
  | Answer pointed   | The answer with niqqud, like כֶּלֶב טוֹב                   |
  | Part of speech   | Like noun, verb, or adjective                          |
  | Gender           | For a noun: m, f, or mf                                |
  | Forms            | One per line, like “plural: כְּלָבִים”                    |
  | Binyan           | For a verb, like pa'al or hitpa'el                     |
  | Root             | Optional. Like ה־ל־ך                                   |

  The table is in the new field order, and the last seven are the collapsed ones.
- **The deck's description links to `/he/studying/`**, so help is on the page with “Study Now”.
- **These changes start in the repo, and one script brings my Anki up to date.** That reverses the
  usual direction, where I edit in Anki and snapshot, because there is too much to paste by hand. I
  run the script myself, in Anki's debug console. It isn't committed, since it runs once.
- **Until I run it, nobody runs `pnpm snapshot-note-type` or edits a template in my Anki.** My Anki
  still has the older templates and Styling, so a snapshot would copy them back over the repo's. A
  change to a template is made in `packages/anki/src/note-type/`, with its hash appended to
  `versions.json` by `recordVersions`, and then `just rebuild-starter-deck`.
- **This doesn't wait for “Read a verb's past aloud too”** (`text-to-speech-fallback.md`), which
  edits some of the same templates. Whichever lands second rebases, and rebuilds the starter deck.

## PR 1: Spell out a word's forms

- The card helper writes `feminine`, `masculine plural`, `feminine plural`, `plural`, `present`, and
  `future`. It still reads the abbreviations, so an older word opens with its forms filled in.
- The new labels hold spaces, which `formsByLabel` doesn't match today.

## PR 2: Order, collapse, and describe the fields

- The repo records each field's order, direction, description, and whether it is collapsed, with the
  deck's description. `just rebuild-starter-deck` writes them into the starter deck. The first PR of
  `anki-setup-and-template-sync.md` needs the same record, and then has less to do.
- Tests: no description is over 55 characters, and each optional field's says so.

## PR 3: Rename Production to Writing

- The card type, the `Hebrew::Writing` subdeck, the `Hebrew Writing` preset, and both hint fields.
- The card helper's labels and messages, Claude's prompts, the site with its pictures, the README,
  and the other plans.
- The script, in the PR's description. It brings my Anki the repo's templates and Styling with every
  change above, and replaces the labels in the `Forms` of words I already have.
- `note-type/README.md` no longer says to hold off on a snapshot.
- It merges only when I'm ready to run the script, because the card helper won't save a word while
  its field names differ from Anki's.

## Bringing my Anki up to date

On the day PR 3 merges, and before my partner's first import:

1. Sync the phone, and then the computer, so no review is lost.
2. Make a backup, and run the script.
3. Sync, and choose to upload. On the phone, choose to download.
4. Run `just install-addon`, and then `pnpm snapshot-note-type`, which should find nothing changed.
5. Export the deck for my partner.

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test`, and
  `pnpm test:screenshots` for each PR.
- After PR 1, render my words through Anki's engine again at 390×690, since its longer labels may
  wrap. The answer is on the screen on every back. With 400px above a keyboard, the typing box was
  out of view on 11 of the 115 words, mostly those with long lists of meanings.
- Run the script on a throwaway collection holding my words. Every word keeps its cards and their
  scheduling, new words land in the right decks, and a second run changes nothing.
- In `just sandbox-anki`, open a word in Anki's editor at its default size. No description is cut
  off.
