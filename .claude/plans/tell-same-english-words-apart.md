# Tell words with the same English apart

## Context

A Writing card shows English and asks for the Hebrew, and one English word can be several Hebrew ones. Adding
or saving a word now has it and the deck's other words name each other on their cards, as “not אוטו” under “car”.
For the rest, a learner is still meant to write brackets in the meaning. That asks a beginner to know
something they don't: that Hebrew splits “to know” into לדעת and להכיר, as Spanish does with *saber* and *conocer*, and how the two
differ.

The “Writing hint” did three jobs, and each has a better answer:

| Problem | Example | When it matters | Answer |
| --- | --- | --- | --- |
| English has two senses | bank, for money or of a river | From the first word | Brackets or a picture, as today. The learner can see this one. |
| Hebrew splits what English doesn't | “to know”: לדעת or להכיר | From the first word, since the card teaches too much | An exact meaning on every card, and a line in the form that says so |
| Two Hebrew words are both right | “here”: פה or כאן | Once the deck has both | The card names the other word |

So with few words the meaning has to be exact, and with many the deck itself knows which words compete. The learner needs
no AI for either. So the form no longer has a Writing hint, and Claude neither writes nor checks one. The note type and the Writing
card still have the field. A save keeps what it holds, in `noteToSave`, and a new word leaves it blank.

### What was established

Measured on 2026-12-28, on my deck's 115 words (read-only), the local index and a public list of frequent words:

- **Most Writing hints guarded against words the deck doesn't have.** Of the 12 I had, which AI wrote, only those of כביש and
  דרך tell apart two words in my deck. The cars and boats there use brackets already.
- **Clashes grow with the deck.** In a deck of the most frequent words, with all of Wiktionary's everyday meanings, 26%
  of 250 words, 29% of 1,000 and 35% of 3,000 share English with another word and have no brackets that differ. That
  is likely high, since learners keep fewer meanings, but it is too many to write by hand.
- **`senseKeys` matches about 32 of 42 well-known splits** in Wiktionary's wording, by an estimate made before it was
  built. Most of the other 10 have different English, like “to ask for”, so their cards are clear.
- **Wiktionary often states a split in its Hebrew entries**: “To know (a fact)” and “To know (someone)”.
- **It states more in its English ones.** Their translation tables give Hebrew words for each sense: under “know”, ידע
  is “be justifiably certain or sure about” and הכיר is “be acquainted or familiar with”. True synonyms share a row, as
  למה and מדוע do.
- **Those tables are quiet enough to show, once the other word's Hebrew entry also gives that English.** They then say
  something for 30 of 143 common words, and by my reading 24 of the 30 are useful. They catch 15 of 20 well-known
  splits, and miss “to ask”, “to wear”, “to win”, “to meet” and “class”. The list this replaces, of every Hebrew word
  with the same English, showed for 81 of my 115 words.
- **An example's English on the Writing front settles only about half the words I looked at**: “I know the answer”, but
  not “We have a car”.

Measured on 2026-12-30, on the same deck, the local index and a public list of the 50,000 most frequent Hebrew spellings:

- **Labels were the only brackets in my deck that hid a clash.** The other brackets do tell the words apart, as for boat,
  road, this and nurse. The three cars say only “(formal)”, “(colloquial)” and “(neutral register)”. Now that
  `asidesTellApart` ignores such a label, they name each other once one is saved.
- **930 English meanings belong to two or more of the common Hebrew words**, those among the 5,000 most frequent
  spellings. In a sample of about 45, by my reading, 1 in 5 was a real split, so a list of them has about 200 entries.
- **The Hebrew index has some of the splits that the English tables miss**, such as four verbs for “to wear” and
  “to win (a prize)” for לזכות. It lacks לבקש under “to ask”.
- **The index is too noisy to show as it is.** The other words with brackets that differ showed for 37 of my 115 words,
  and by my reading about 15 were useful.

Deleting the Writing hint from the note type, tried in throwaway collections on Anki 26.9:

- **It needs a full sync on every device.** It keeps every card.
- **Anki rewrites a card that still names a deleted field.** The Writing card then matches no version that
  `set_up.py` knows, so the card helper takes it for one the learner edited, and never updates it again. Updating the
  card first avoids this, and needs no full sync.
- **Two learners must both delete it before they share a deck again.** Otherwise the imported words land in a second
  note type, “Hebrew+”, where the card helper can't find them.
- **Few people have the add-on.** Its one release has 5 downloads, so this will never be cheaper.

## Decisions

### Two words in the deck

- **The card names the other word.** Where two words list the same English, the Writing front says “not אוטו” in gray
  under “car”, and every back says “also אוטו”. The card helper fills this in, since it is a fact about the deck and not
  a guess.
  - *Rejected: brackets someone writes, because a beginner doesn't know the difference, and true synonyms have none.*
  - *Rejected: accepting either word, because the learner could always type the one they like.*
  - *Rejected: an example's English on the front, because it can't separate synonyms and makes every review longer.*
  - *Rejected: the first letter, because it teaches nothing, and in my old Spanish deck cards with such a hint still
    failed 9.1% of reviews, against 8.2% for Writing cards as a whole.*
- **A tricky form's front says “not a form of אוטו”**, from the names in `Meanings`, so nothing more is written or kept up to
  date. The README of `note-type/` says why.
- **Each meaning names its own**, so לרצות says “not לבוא” only beside “to want”.
- **Brackets win where only one word is right.** A meaning whose brackets already tell it apart, by `asidesTellApart`,
  names nothing. So “to know (a fact)” stands alone, and a plain “to know” beside it still names the other.
- **A label such as “(formal)” or “(colloquial)” doesn't tell words apart**, by `asidesTellApart`, since both
  words are still right. The card shows the label and the name: “car (formal)”, “not אוטו”. It makes the card a little
  easier, because the name rules out one answer.
- **No word names another for a meaning in old or rare Hebrew**, by `isRareSense`. *Rejected: leaving out a meaning that
  starts with “(colloquial)” or “(slang)” too, because everyday words have them. Wiktionary's only meaning of אוטו is
  “(colloquial) car”.*
- **Adding or saving a word updates the others too**, because a new רכב makes the older card of מכונית unclear as well.
  One Undo takes it all back. *Rejected: only the new word, because the learner must remember which came first. Rejected:
  a second click, because it would come up on too many words.*
  - **The older word names what it would if it were saved itself**, by `changesToOtherNotes`, so it catches up with the
    whole deck. Only a meaning that the two words share changes.
  - **The review says so in one sentence, however many words change**, in `OtherNoteChanges.svelte`: “מכונית and אוטו will change
    too. Their Writing cards will also say “not רכב”.” `choose-cards-per-word.md` and `card-preview.md` add more to the same
    review, which has to fit a phone. *Rejected: a line for each word, because the lines read alike.*
  - **No word changes unseen.** When a search finds one only after the learner confirms, or one changed in Anki since, the
    save writes nothing and goes back to the review.
- **Only the names in another word's `Meanings` ever change**, and only where the field reads back exactly as the card
  helper writes it. The review says so when it leaves a word alone.
- **The names live in `Meanings`**, as prepositions do, so there is no new field and no full sync. They read correctly
  as “car (also אוטו)” where our Styling doesn't reach, such as the Browse table or a Styling the learner edited.
  `otherWordsFromHtml` reads them back only where they are exactly as the card helper writes them.
- **A name isn't the learner's to edit, so it is never in the draft.** Leaving a word whose names are out of date asks
  nothing, but Save is offered, so an older word can catch up. A word deleted in Anki stays named until the next save,
  which is harmless.
- **A save waits for the search under way**, by `settledNaming`, so a quick click doesn't leave out a name. If the search
  fails, the word keeps the names it had.
- **Claude's check never gets the names**, because a search that answers late would make a paid answer outdated.

### The first word

- **A meaning says how much of the English the Hebrew covers**, as “to know (a fact)” does. It shows on every card, so
  it teaches where a hint on one card only warned.
- **Claude adds such brackets where everyday Hebrew uses another word for part of the English**, or where the word is
  casual. Its check asks for them on a meaning that lacks them. It adds none to a true synonym, since
  `asidesTellApart` would take them for a difference, and the card would stop naming the other word.
- **Claude isn't told what is in the deck when it words a meaning**, because it knows the other words, and the cards
  handle the deck's own.
- **The form says when Hebrew has another word, in one quiet line under the meaning.** It is never amber, since nothing
  is wrong. It isn't on the cards, where the meaning's own words do the job. It shows at most three words, and none
  that the deck's notice already names.
- **The line comes from a list of our own, checked in**, of about 200 splits between common words. The learner's page only
  reads it. *Rejected: a second dictionary file from Wiktionary's English entries, because it adds a download, a license, a
  release step and an index table for one gray line. Rejected: every Hebrew word with the same English, because it is mostly
  noise and says nothing of the difference.*
- **A developer's script makes the list, and Claude judges it.** The script finds the candidates in the index, and Claude
  says which are real splits. Claude's answers vary from run to run, so what is stable is the list: a later run asks only
  about candidates that are new or changed.
- **Claude judges one English meaning per request**, since it does better with one thing to think about. *Rejected: a Claude
  Code skill, because its context fills with the other words, and each session would judge differently.*
- **An entry ships when two separate requests to Claude agree on it**, with Wiktionary's definitions in front of both. No
  fluent speaker is available. The line only advises, and Claude already writes such brackets for a learner with a key.
  When in doubt an entry is left out.

## PR 1: Remove the Writing hint from the note type

- Release it soon, before more people have the field. It needs no other PR here. My deck has no words left that use the field.
- The field goes from `note-type.ts` and the Writing card's front and back, with a new recorded version of each, and
  from what still reads them, such as `field-labels.ts` and the line in `noteToSave` that keeps its value.
  `pnpm snapshot-note-type` and the fixtures are taken again from Anki after the field is deleted there, since a fixture
  is real data.
- `find_fields_problem` in the add-on accepts a leftover “Writing hint”, and nothing else it doesn't know. So the card
  helper works before and after the field is deleted.

## PR 2: A script that makes the list of splits

It has two commands, so that what the free one finds can be read before paying for the other:

1. **`pnpm hebrew-splits:find-candidates`** reads the index and the list of frequent spellings, which I put
   in `data/`. For each English sense, by `senseKeys`, that two or more common words give, it writes the words and their
   definitions to `data/`. Rare senses are left out, by `isRareSense`. The same input always gives the same file.
2. **`pnpm hebrew-splits:ask-claude`** asks Claude about each candidate that has no verdict yet: a split, synonyms,
   or neither. For a split, Claude gives each word's brackets, and may add an everyday word that the candidate lacks, such
   as לבקש for “to ask”. A second request, which doesn't see the first one's reasons, then checks each split. Whatever it
   disputes is recorded as neither.

- **The verdicts are one checked-in file**, a line per English meaning, with a hash of what Claude was asked. That includes
  synonyms and neither, or each run would pay for them again. The page reads only the splits. The brackets are our own
  words, so no Wiktionary text lands in git.
- **What keeps it cheap**:
  - The Batch API, at half price, since no one is waiting. Most of the cost is what Claude writes, which caching doesn't
    help.
  - The instructions come first and are the same in every request, with `cache_control` and a 1-hour lifetime. Within a
    batch, cache hits aren't guaranteed, so the run prints how many it got.
  - Only a split gets the second request.
  - It prints an estimate and stops unless given `--yes`. `--limit 40` tries a sample.
  - The batch's ID is saved in `data/`, so a run that was interrupted picks up its answers rather than paying again.
- **A sample of 40 decides whether the list is made at all.** I read its verdicts before the full run is paid for or PR 3 is
  started. If fewer than about 3 in 4 of its splits would help a learner, even after a change to the prompt, drop the list and
  PR 3.
- A full run is very roughly $5 to $10 with Opus at medium effort, as the app uses. Run 40 first, read them, and work out
  the real cost from that. **Both cost money, so ask me first.**
- A batch can't take `fallbacks`, so its settings are `REQUEST_SETTINGS` without that and its beta. A refused, failed or
  unreadable answer is recorded nowhere, so the next run asks again.
- The script lives in `apps/editor/scripts/`, which may import both the index and `packages/claude`. `.claude/settings.json`
  asks before `pnpm hebrew-splits:ask-claude`, as it does before `pnpm eval`. The README says when to run both: after a
  new dictionary.
- Tests: the candidates from the fixture dictionary, which ones a second run asks about, and what each pair of answers
  records. One test reads the checked-in file: each split has two or more words, and `asidesTellApart` holds between any
  two of them. The script itself drops a word that isn't in the index, since CI has no index.

## PR 3: Say when Hebrew has another word

- A line under the meaning, beside `OtherWords.svelte`'s: “Hebrew has another word for “to ask”: לבקש, for a favor.” It
  shows when the list has the learner's word under that English.
- When the meaning has no brackets, a button beside it adds the list's: “Use “to ask (a question)””. So the learner needn't
  know how the words differ.
- **The cards name the other word of a split when the deck has both**, though their English there differs. My deck has רחוב as
  “street” and כביש as “road (paved, for cars)”, so nothing says “not כביש” under “street” today, on the Writing card or a
  tricky form. A meaning names the list's words for its own English, and brackets still win, as they do in `otherWordsFor`.
  - The search has to find the list's words by their Hebrew, since `findSameMeaningNotes` goes by the English. Adding or saving
    כביש has to update רחוב too, by `changesToOtherNotes`.
  - The deck's notice lists a word named this way, so the line about another word leaves it out.
  - *Rejected: comparing with Wiktionary's definitions of the deck's words instead. All of them added 5 names to my 115
    words, such as “not ילדה” under “woman”, and only כביש was useful. The first definition alone added just כביש, but it
    needs its own search for one word that the list should cover.*
- Tests: a word on the list, one whose other word the deck has, one that isn't on the list, and the button. For the names: a
  split the deck has both words of, one with brackets, and the older word changed by a save. Screenshots of `meanings`.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- PR 1: `pnpm build`, then `just lint && just check && just test`.
- Each PR that changes the editor: the screenshot specs of `meanings`, `examples` or `save`,
  looking at each new image. Each PR that changes the site: `pnpm site`, at a phone's width too.
- For PR 2, read every verdict in the sample of 40. About 8 of them will be splits, so try more if they don't settle it.
- Before PR 1 is released, run the steps below in two `just sandbox-anki` profiles that share a deck.

## Moving our cards

**Before the next release, fix the Styling in my Anki.** It is a draft from before #489 merged, which `versions.json`
doesn't know, so the card helper takes it for one I edited and never updates it. A card that names a word would say “car,
not (also אוטו)”. Paste `styling.css` over it in Tools › Manage Note Types › Cards, and check my partner's too.
It also has the rule for `.no-hint`, which the snapshot in PR 3 must keep.

The rest is for the Writing hint. These are mine to do, in this order. My partner's Anki needs them too, on the same
evening, with no deck shared until both are done.

1. Install the release that has PR 1, and add or save a word. That updates the Writing card, which has to come before
   step 3.
2. Sync every phone and computer.
3. In Anki, choose Tools › Manage Note Types, select “Hebrew”, click “Fields”, and delete “Writing hint”. Then sync,
   and choose to upload. On the phone, choose to download.

Then a last small PR has `find_fields_problem` stop accepting the old field.

## Left out

- **Naming words across a whole deck at once**, such as one just imported. Each word catches up the next time it or a
  word like it is saved.
- **Noticing in a review that the learner typed the other word.** Add-ons don't run on a phone, and the card already
  names it.

## Open

- **Open:** whether anyone else installs a release that still has the Writing hint before PR 1 is out. If so, the check
  in `check_up.py` must tell them how to delete the field.
