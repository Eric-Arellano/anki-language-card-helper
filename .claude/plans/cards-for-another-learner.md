# The cards and Anki's own editor make sense to another learner

## Context

My partner is about to study this deck, and I built its cards for myself. I rendered all 115 of my
words through Anki's engine with their real pictures, at a phone's size (390×690), 2026-12-26:

- **Pictures hide the answer.** On 31 words, the Reading and Listening backs push the pointed Hebrew
  off the screen. The Styling shrinks only the pictures above the answer line, and those two backs
  hold theirs below it.
- **Pictures hide the typing box.** With a phone's keyboard up, which leaves about 400px, the box is
  out of view on 69 words.
- **Some fronts don't say what to do.** Adjectives, adverbs, phrases, and other words show a bare
  box. A variant shows only its English.
- **Color alone gives a noun's gender**, and no card says what blue means.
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

- **On a back, the answer comes first and the pictures after it**, small and side by side. A mock of
  this left the answer off the screen on none of the 115 words, and the typing box out of view on
  22, mostly those with long lists of meanings.
- **The card spells out “masculine” or “feminine”** under the answer, which also teaches the colors.
- **A noun keeps its טוב on every back.** Each review then repeats the gender in a real phrase.
  *Rejected: the word alone on Reading and Listening backs, to match an English that says only
  “table”.*
- **Every Writing front says what to type**, in a plain sentence, and the line goes away once the
  card is answered:

  | Part of speech      | Line                                        |
  | ------------------- | ------------------------------------------- |
  | noun                | Type the noun and the matching form of טוב  |
  | verb                | Type the infinitive and the past for “he”   |
  | pu'al, huf'al verb  | Type the past for “he”                      |
  | any but `other`     | Type the adjective, Type the adverb, …      |
  | `other`             | Type the word                               |

  - *Rejected: an example, like כלב טוב, because it gives away the answer on that word's own card.*
  - *Rejected: naming טוב or טובה, because a noun that is only plural takes neither.*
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
- **This doesn't wait for “Read a verb's past aloud too”** (`text-to-speech-fallback.md`), which
  edits some of the same templates. Whichever lands second rebases, and rebuilds the starter deck.

## PR 1: The answer fits on a phone, and every card says what to do

- The templates and the Styling: the answer before the pictures, the gender in words, the line on
  each front, “Hint:” before either hint, and “Say it in Hebrew” on a variant's front.
- Pictures on a front shrink only on a narrow screen, so a computer keeps today's size.
- Every Listening back shows the spelling without niqqud, not only a noun's.
- Play buttons are dark in night mode, and the typing box has an even border.
- The branches for a blank `Answer pointed` go, since the card helper always fills it in.
- `versions.json`, the starter deck, the card screenshots, and the site's pictures and quoted lines.

## PR 2: Spell out a word's forms

- The card helper writes `feminine`, `masculine plural`, `feminine plural`, `plural`, `present`, and
  `future`. It still reads the abbreviations, so an older word opens with its forms filled in.
- The new labels hold spaces, which `formsByLabel` doesn't match today.

## PR 3: Order, collapse, and describe the fields

- The repo records each field's order, direction, description, and whether it is collapsed, with the
  deck's description. `just rebuild-starter-deck` writes them into the starter deck. The first PR of
  `anki-setup-and-template-sync.md` needs the same record, and then has less to do.
- Tests: no description is over 55 characters, and each optional field's says so.

## PR 4: Rename Production to Writing

- The card type, the `Hebrew::Writing` subdeck, the `Hebrew Writing` preset, and both hint fields.
- The card helper's labels and messages, Claude's prompts, the site with its pictures, the README,
  and the other plans.
- The script, in the PR's description. It makes every change above in my Anki, and replaces the
  labels in the `Forms` of words I already have.
- It merges only when I'm ready to run the script, because the card helper won't save a word while
  its field names differ from Anki's.

## Bringing my Anki up to date

On the day PR 4 merges, and before my partner's first import:

1. Sync the phone, and then the computer, so no review is lost.
2. Make a backup, and run the script.
3. Sync, and choose to upload. On the phone, choose to download.
4. Run `just install-addon`, and then `pnpm snapshot-note-type`, which should find nothing changed.
5. Export the deck for my partner.

## Verification

- `pnpm lint && pnpm check && pnpm test`, `just lint && just check && just test`, and
  `pnpm test:screenshots` for each PR.
- Measure the 115 words again at 390×690. The answer is on the screen for every Reading and
  Listening back.
- Look at a noun, a verb, an adjective, and a variant in light and night mode, on a phone and a
  computer.
- Run the script on a throwaway collection holding my words. Every word keeps its cards and their
  scheduling, new words land in the right decks, and a second run changes nothing.
- In `just sandbox-anki`, open a word in Anki's editor at its default size. No description is cut
  off.
