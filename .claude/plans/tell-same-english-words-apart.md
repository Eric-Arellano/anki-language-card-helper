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
no AI for either. So neither the form nor the note type has a Writing hint any more.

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

Measured on 2027-01-01, when the list was made:

- **It has 238 splits**, of 1,071 English meanings that were asked about, for $2.35. By one reading of them all, nearly
  every one is right. Three more were taken out by hand, as “call” was, which lacked שיחה.
- **Of 12 wrong entries written to test the second request, it caught all 12**, such as חמור for “serious (a medical condition)”.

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
    too. Their Writing cards will also say “not רכב”.” The review also names the word's cards, and
    `card-preview.md` adds more to it. It has to fit a phone. *Rejected: a line for each word, because the lines read alike.*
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
- **The line comes from a list of our own, checked in**, `hebrew-splits/verdicts.json`. The learner's page
  only reads it. *Rejected: a second dictionary file from Wiktionary's English entries, because it adds a download, a
  license, a release step and an index table for one gray line. Rejected: every Hebrew word with the same English, because it is mostly
  noise and says nothing of the difference.*
- **An entry ships when two separate requests to Claude agree on it**, with Wiktionary's definitions in front of both. No
  fluent speaker is available. The line only advises, and Claude already writes such brackets for a learner with a key.
  When in doubt an entry is left out. A correction by hand stays, since a later run asks only about what is new or
  changed.

## PR 1: Say when Hebrew has another word

- A line under the meaning, beside `OtherWords.svelte`'s: “Hebrew has another word for “to ask”: לבקש, for a favor.” It
  shows when the list has the learner's word under that English.
- What the list holds, in `verdicts.ts`:
  - Most of its entries aren't splits, and are there only for the script, so the page shouldn't have to load those.
  - Eight splits have more than three words, such as “to wear”, and the line shows at most three.
  - A word may be missing from the dictionary, as להשכיר is, so nothing may count on looking one up.
  - Words are unpointed. “Plague” has דבר, which a beginner knows as “thing”.
- When the meaning has no brackets, a button beside it adds the list's: “Use “to ask (a question)””. So the learner needn't
  know how the words differ.
- **The cards name the other word of a split when the deck has both**, though their English there differs. My deck has רחוב as
  “street” and כביש as “road (paved, for cars)”, so nothing says “not כביש” under “street” today, on the Writing card or a
  tricky form. A meaning names the list's words for its own English, and brackets still win, as they do in `otherWordsFor`.
  - The search has to find the list's words by their Hebrew, since `findSameMeaningNotes` goes by the English. Adding or saving
    כביש has to update רחוב too, by `changesToOtherNotes`.
  - **Open:** the list has neither “street” nor “road”, which Claude judged not to be splits. So it doesn't cover the pair above
    unless someone adds it by hand. Without that, count how many pairs in my deck this would name before building it.
  - **Open:** how to tell that a note found by its Hebrew is that word in that sense. The deck's שיעור is “lesson”, which
    “rate” shouldn't name, though its שיעור is on the list.
  - **Open:** what the back says. “also כביש” under “street” would teach that both are right, which is so of synonyms but not of a
    split.
  - The deck's notice lists a word named this way, so the line about another word leaves it out.
  - *Rejected: comparing with Wiktionary's definitions of the deck's words instead. All of them added 5 names to my 115
    words, such as “not ילדה” under “woman”, and only כביש was useful. The first definition alone added just כביש, but it
    needs its own search for one word that the list should cover.*
- Tests: a word on the list, one whose other word the deck has, one that isn't on the list, and the button. For the names: a
  split the deck has both words of, one with brackets, and the older word changed by a save. Screenshots of `meanings`.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`.
- Each PR that changes the editor: the screenshot specs of `meanings`, `examples` or `save`,
  looking at each new image. Each PR that changes the site: `pnpm site`, at a phone's width too.

## Left out

- **Naming words across a whole deck at once**, such as one just imported. Each word catches up the next time it or a
  word like it is saved.
- **Noticing in a review that the learner typed the other word.** Add-ons don't run on a phone, and the card already
  names it.
