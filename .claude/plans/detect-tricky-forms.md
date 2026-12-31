# Detect a word's tricky forms, in place of blank variant boxes

**Order**: PRs 1 to 3 in sequence, then PRs 4 to 7 in parallel, then PR 8.

PR 3 waits for the open question of where the offers go. PRs 1 and 2 don't depend on it.

## Context

A “variant”, as the app calls it today, is one more card for a single form of a word, such as “good tables” for
שולחנות טובים. A learner gets one in two ways. The app notices an irregular plural and offers to fill a variant in, or
the learner clicks “+ Add a card for a tricky form” and writes both sides.

The button asks a beginner to know which forms are tricky, and to write them with niqqud. The Reading hint had the same
problem, and now the app finds the words that need one. This plan does the same for variants. The app finds more kinds of
tricky form, says why each is tricky, and offers a card in one click. Then the button goes.

### What was established

Measured on 2026-12-31, on my deck's 115 words (read-only), the local index and a public list of the 50,000 most frequent
spellings in film subtitles:

- **Detection already finds most variants I made.** 19 of my words have one, all of them nouns. The rule for plurals finds
  17. It misses כלבה, which PR 4 finds, and מכוניות, which is regular. No word has a second variant.
- **All 4 suggestions I left were compounds of בית**, such as בית ספר, whose plural I already practice with בית.
- **I drop the “good” where the ending agrees with the gender.** I wrote “houses” for בתים, not “good houses”.
- **About 1 in 6 common nouns has an irregular plural by the rule in `plural.ts`**: 81 of the 492 that have a plural and a gender,
  among the 3,000 most frequent spellings.
- **The infinitive doesn't predict the future of about 1 in 10 common verbs**, by the rule in “Decisions”. It is 7 of my 18,
  because beginner verbs are the irregular ones.
- **“I” is said more than “he” in the future**, for the two verbs I counted: אלך 27,035 times and ילך 5,779, and אקח 23,370
  times and ייקח or יקח 17,272.
- **Wiktionary gives exactly one pointed “I” future for 2,032 of 2,118 verbs.** The index doesn't hold it yet.
- **15 adjectives change “o” to “u” in the feminine**, as אדום → אדומה does. Most are beginner words.
- **8 nouns change their first vowel in the feminine**: 7 as כלב → כלבה does, and דוב → דובה.
- **Every number from 1 to 19 has both genders in Wiktionary.** Typing שלוש or “three” fills in the masculine שלושה today.
  Wiktionary also files עָשָׂר, “-teen”, as a number whose feminine is עֶשְׂרֵה.
- **Wiktionary's definitions aren't ready to be a prompt.** Of the 81 common nouns with an irregular plural, 25 start with a
  label, 5 have a colon and 6 have a long explanation in brackets. About 1 in 4 common verbs starts with a label, as in
  “(transitive) to …”, and about 1 in 7 verbs is written “To want.”, with a capital.
- **That extra text often tells two words apart.** It is in the first definition of 198 common verbs, adjectives and nouns with an
  irregular plural, and 67 of those share their first synonym with another common word. For 54, the cards wouldn't name at least
  one such word, because the brackets already tell the two apart.
- **Wiktionary lacks some prepositions with “me”**: it has איתי, אותי and אליי, but not ממני, כמוני or לפניי.
- **Phrases can't be detected.** Wiktionary lists another form for 3 of its 350, and ברוך הבא is the only common one.

Too few variant cards have been reviewed to say whether they are hard: 8 reviews, with 14 of the 19 cards still new.

Tried in throwaway collections on Anki 26.09.5:

- **Anki can put a field in an attribute**, as `data-form="{{text:Variant 1 answer}}"`, and drops its HTML. A straight
  double quote in the field, as in דו"ח, ends the attribute early.
- **Renaming fields and card types is safe.** It asks for no full sync, and every card keeps its schedule. Anki writes the new
  field names into the templates itself, even one that the learner edited. One Undo takes it back. New template text can
  go in with the same update.
- **A shared deck still imports into the one note type**, whether the sender, the receiver, both or neither had renamed.
  Where only the sender had, the import renamed the receiver's too.

## Decisions

### What the learner sees

- **The app offers a card, and the learner checks a box to add it.** It starts unchecked. *Rejected: checked, as the Reading
  hint's readings are, because a card costs review time every day and a hint costs none.*
- **The button for blank boxes goes.** A form that the app misses can be its own word, which gives it Reading and Listening
  cards too. Examples are ברוכה הבאה, אשתי and קח. *Rejected: a list of the word's forms to choose from, because it keeps the
  idea that a beginner has to understand. Rejected: the button for phrases alone, because it is for very few words.*
- **The offers go under the name “Tricky forms”**, in one place that shows only when the app finds a form, or the word already has
  such a card. That place takes over from both the box under “Grammar” and the “Variants” row.
- **Open:** where in the form that place is. Under “Grammar”, each offer would sit beside the form it is about. In “Make your cards
  better”, it would sit with the other optional parts. I may also remove the line “Your word needs only the parts above”, and
  then nothing would keep an optional part out of the top of the form. The answer may move Comments too, so settle both together.
- **Each offer gives its reason, then the checkbox**:

  > שֻׁלְחָנוֹת ends in ־ות, like most feminine plurals, but the word is masculine.
  >
  > ☐ Add a card for שֻׁלְחָנוֹת טוֹבִים, “good tables”

- **Checking the box shows the English and the Hebrew to edit, and a place for images.** Unchecking empties them. The box counts as
  checked while a variant's answer holds the form, as `PluralHints.svelte` works out now, so nothing records it.
- **A form that Anki already has a card for shows its fields with no checkbox**, because emptying a field doesn't remove the card from Anki.
- **A word shows at most two offers**, since the note type has room for two. A plural comes before a feminine.
- **“Variant” becomes “tricky form” everywhere**: in the card helper, on the site, in the code and in Anki. The fields are “Tricky form
  1 prompt” and “Tricky form 1 answer”, and the card is “Tricky form 1”. The name says what the card is for, and the review
  then names the card as Anki does.
- **The add-on renames them in Anki on the next add or save**, as it updates the templates, so no learner does anything.
  *Rejected: asking the learner to rename them, because the card helper would refuse to work until they did. Rejected: leaving
  Anki's names, because the same card would then have two.*

### Which forms

| Kind | Tricky when | Asks | Answer |
| --- | --- | --- | --- |
| Plural | Its ending is the other gender's | good tables | שֻׁלְחָנוֹת טוֹבִים |
| Plural | Its letters change | houses | בָּתִּים |
| Noun's feminine | Its first vowel changes | Wiktionary's own definition | כַּלְבָּה |
| Adjective's feminine | “o” becomes “u” | red (feminine) | אֲדֻמָּה |
| Verb's future | The infinitive doesn't predict it | I will learn | אֶלְמַד |
| Number | It has a masculine | three (masculine) | שְׁלוֹשָׁה |
| Preposition | It is on our list | with me | אִתִּי |

- **טוב joins a plural only where the ending misleads**, since that is where it teaches something. A plural whose letters change
  is asked for alone.
- **The English comes from the first synonym of the first meaning**: “good fathers”, not “good fathers, dads”. Where the app
  can't write it, the box still adds the Hebrew, and asks for the English. `rewordFirstSense` does
  this, for every kind that takes its English from a meaning.
  - Labels, brackets and what follows a colon all stay, where they were: “(Modern Israeli) good streets”, “days: the period between
    dawn and dusk”. The learner can shorten the English, and already chose this wording for the word's other cards.
  - *Rejected: leaving out what seems only to explain the word. “(intransitive) to change” is השתנה and “to change” is שינה, and
    פעם would ask for “good times”, which could be זמנים. Where brackets tell two words apart, the front wouldn't warn of it
    either, because it chooses which words to name by the whole meaning.*
- **A compound stays quiet when the deck has its first word**, so בית ספר says nothing once the deck has בית. If the search of
  the deck fails, the offer shows.
- **A future is predicted when it is the infinitive with its ל replaced**, as in לְדַבֵּר → יְדַבֵּר. Two changes that a class teaches
  don't count: the ה of a binyan goes, as in לְהַגִּיד → יַגִּיד, and a last ־וֹת becomes ־ֶה, as in לִרְצוֹת → יִרְצֶה.
  A verb is also left alone when its only change is the “a” that א, ה, ח or ע brings, as in לִשְׁמֹעַ → יִשְׁמַע, because a class
  teaches that as a pattern. This replaces the note in `verb.ts` that rejects suggestions for verbs. That note was about a check
  that flagged להגיע and missed לאכול, and this rule gets both right.
- **A verb's card asks for “I”, and its back also shows “he”.** The learner says “I” most, and the two differ only in the first
  letter. *Rejected: a card for each, because the verb would have five cards and the second would teach little.*
- **A number's word is its feminine**, because counting uses it. The masculine is the tricky form.
- **The prepositions are a short list of our own, checked in**: עם, מן, את, כמו, בלי, על, אל, לפני and אחרי. Regular ones, such
  as של → שלי, are left out. *Rejected: Wiktionary's forms, because it lacks several.*
- **A form is never worked out by the app.** It comes from the word's own inputs, Wiktionary or our list. With none or several to
  choose from, nothing is offered.

### The card

- **The back names the whole answer, in its gender's color**: “a form of שֻׁלְחָן טוֹב” in blue. A verb shows its infinitive and past.
- **The back says why a plural's ending misleads**: “masculine, but the plural ends in ־וֹת”. The gender is normal and only the
  ending is odd, so the line never calls the gender unusual.
  - The Styling works it out from the answer, so nothing is stored, and cards already in a deck get the line.
  - *Rejected: writing the reason into the answer, because the computer voice would read it aloud. Rejected: a new field,
    because it needs a full sync.*
- **A verb's back lists its present and future too**, which is where “he” shows. A noun's doesn't, since its one line would repeat
  the answer.

## PR 1: Rename variants to tricky forms

A prefactor. Only names change.

- The fields, card types, template files and code identifiers, such as `VARIANT_ANSWERS`, take the new name. So do the labels in the
  form, Claude's prompts and the site.
- `set_up.py` renames our fields and card types that still have the old names, in the same update as the templates.
  `versions.json` keeps the old hashes under the new file names, so a template nobody edited is still recognized.
- Until that first write, Anki holds the old names. `find_fields_problem` accepts them, and `anki_reads.py` answers with the new
  ones. Otherwise a word opened before the write would seem to have no tricky form.
- The old names stay in one map, marked for removal once both our Ankis are renamed.
- Take the snapshot and the fixtures again from my Anki after it is renamed, since a fixture is real data. Until then,
  the tests of the rename read today's fixtures, which hold the old names.
- `AGENTS.md` says that `set_up.py` never changes a template someone edited. A rename changes the field names in one, so say so.
- Tests: in `tests/set_up/`, a collection with the old names keeps its cards, their schedule and an edited template, asks for no full
  sync, and one Undo takes back both the rename and the word. In `test_anki_reads.py`, a word read before the rename.

## PR 2: Say on the card why a form is tricky

- Both tricky form backs show `Answer pointed` in its gender's color after “a form of”. They fall back to `Word pointed`, then `Word`,
  as the other backs do.
- Under it, an empty element carries the answer in `data-form`. The Styling writes the line when the answer has a word in ־וֹת and
  ends in טוֹבִים, or has a word in ־ים and ends in טוֹבוֹת. That covers שְׂדוֹת תְּעוּפָה טוֹבִים too. The selectors match niqqud, so
  a dual such as כְּנָפַיִם, whose י has a hiriq, needs one of its own.
- `Forms` shows on the back when `Binyan` is filled.
- The templates and Styling change with a new recorded version of each, and `note-type/README.md` gets the decisions. The PR
  that removes the Writing hint, in `tell-same-english-words-apart.md`, changes the Styling too, so whichever lands second takes its
  version from the other.
- Tests: `test_card_templates.py` for the fallbacks and a verb's forms. Card screenshots of a masculine noun, a feminine one
  and a verb, since only a browser runs the Styling.

## PR 3: Offer tricky forms in one place

- Settle the open question first. One component then takes the place of `VariantsRow.svelte` and `PluralHints.svelte`, with the
  offers and checkboxes above. The button for blank boxes still works until PR 8.
- `pluralHints` becomes one kind in a function for all kinds, in `packages/card/src/checks/`, so that PRs 4 to 7 each add a kind.
  A kind gives the form, its reason, the English and the answer.
- A compound asks Anki once whether the deck has its first word, through the allowlisted `findNotes`.
- A checked form with no English says so: “Write the English for כַּלְבָּה. Without the English, Anki won't make the card.” Today such a
  word silently gets no card.
- `choose-cards-per-word.md` says that a variant has no checkbox. It now means none in the review.
- Tests: a unit test for the two-offer limit and the order. A module test for checking, unchecking, and a form that Anki has a card
  for. A component test that a checked box reaches the note, and one for a compound with and without its first word in the deck.
  They replace the tests of the “Use … as” button.
- Screenshots: the `unusual-variants` spec becomes `tricky-forms`. It has an offer, a checked offer and a form that Anki has a
  card for, at both widths.
- The site: “Practice an irregular form” in `better-cards.mdx`, “Forms that are easy to get wrong” in `cards.mdx`, and
  `/refresh-showcase` for `extras-variant`.

## PR 4: Offer a feminine that sounds different

- One function compares a masculine and its feminine, for nouns and adjectives. It flags “o” that becomes “u”, and a first
  segol that becomes another sound. A segol that becomes a tsere isn't flagged, since both are “e”.
- A feminine that is another word, such as אם for אב or בת זוג for בן זוג, isn't offered. The site already tells the learner to add it
  as its own word. Its letters show it: they aren't the masculine's with an ending added.
- The English for a noun is the first definition of the feminine's own entry, which `candidate.ts` already reads for its plural. So
  כלבה needs an entry, picked or found by `onlyEntryFor`. An adjective's is the meaning with
  “(feminine)” after its first synonym: “sweet (feminine): having a pleasant taste”.
- A feminine's own irregular plural, which today is offered with blank English, gets the same treatment.
- The reasons: “כַּלְבָּה starts with a different vowel from כֶּלֶב.” “אֲדֻמָּה is said with “u”, but אָדֹם is said with “o”.”
- Tests: unit tests for כלב, מלך, דוב, אדום and מתוק, and for חתול, גדול, שף and בן זוג, which aren't flagged. One for a noun whose
  feminine has no entry.

## PR 5: Offer a verb's future

- The index keeps the pointed future for “I”, so `INDEX_SCHEMA_VERSION` and the add-on's copy go up, and a release needs the new
  dictionary, as the README says.
- The rule compares the infinitive with the future for “he”, which the word already holds. The offer needs an entry for the
  “I” form. For a verb already in the deck, `onlyEntryFor` finds the entry when just one has its niqqud. Otherwise the offer
  waits until the learner picks one.
- The English is the meaning with “to”, or “To”, replaced by “I will”: “to know (a fact)” → “I will know (a fact)”, and
  “(intransitive) to change” → “(intransitive) I will change”. Without a “to”, the English stays blank.
- The reason: “You can't tell the future, אֶלְמַד, from לִלְמֹד.”
- The `*Rejected:*` note in `verb.ts` goes.
- Wiktionary points a few of these differently from what I believe is standard, such as אֵקַּח for אֶקַּח. Both sound the same, and the
  card shows its source's niqqud.
- Tests: unit tests for ללמוד, לאכול, לאהוב, ללכת and לתת, and for לדבר, להגיד, לרצות and לשמוע, which aren't flagged. One each for a verb with
  two “I” forms, a verb in the deck with no entry picked, a meaning with “To” and one without “to”. The
  dictionary's own test covers the new fact.

## PR 6: Make a number's feminine the word

- For a Wiktionary number with a feminine, `candidate.ts` makes the feminine the word. Its spelling without niqqud is the title of
  the feminine's own entry. שמונה has no entry for its feminine, but both genders share one spelling there. Without either, the
  masculine stays the word.
- The entry for “-teen”, עָשָׂר, keeps its masculine, since it isn't a number that anyone counts with. Typing עשר should lead with עֶשֶׂר,
  “ten”.
- Picking the entry fills “Other forms” with “masculine: שְׁלוֹשָׁה”, so every back shows it. The offer reads that line, so it also
  works for a number already in the deck. A pick fills only inputs today, so this is new.
- The reason: “Counting uses שָׁלוֹשׁ, but a masculine noun takes שְׁלוֹשָׁה.”
- Tests: שלוש, שלושה and “three” all fill in שלוש. One each for שמונה, עשר, 13, which has two spellings of its feminine, and 20, which has one
  form.

## PR 7: Offer a preposition with “me”

- The list holds each preposition's form with niqqud and its English, such as “with me”. Each is checked against Pealim, and
  against Wiktionary where it has the form. The PR says where each came from.
- The reason: “Hebrew says “with me” in one word, and עִם changes to אִתִּי.”
- The offer goes by the word and the part of speech, so עם, “a people”, gets none.
- Tests: one on the list, one that isn't, and the noun עם.

## PR 8: Remove the button for blank boxes

- “+ Add a card for a tricky form” and “+ Another variant” go. So does what only they used: `showVariant` and `variantWaits` in
  `optional-fields.svelte.ts`, and the help in `field-help.ts` on how to write one.
- `writing-for-learners.md` names tricky forms beside the Reading hint, as a part with no button because the app knows which words
  need it.
- The site says to add any other form as its own word. That covers “Practice the female form of a word” in `better-cards.mdx`.
- Tests: a word with no tricky form shows nothing about them, which replaces the test of the buttons. The screenshot specs that use
  `addVariant` start from a word with an offer.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and the screenshot specs of the sections it changes.
- PRs 1, 2 and 5: `pnpm build`, then `just lint && just check && just test`.
- PRs 4 to 7: run the new rule over the index's common words, and read what it flags. If more than about 1 in 5 looks
  regular, fix the rule before the offer ships.
- PR 1, in `just sandbox-anki`: start from a collection with the old names, open a word that has a variant, and save it. Then check
  the names in Browse and the card's schedule.
- PR 2, in `just sandbox-anki`: a card made before the update shows the new back.
- PR 3, in `pnpm sandbox`: add שולחן with its card, reopen it, and check that the fields show with no checkbox.

## Reworking my deck

These are mine to do. My partner's Anki needs steps 1 to 3 too. We share no deck until both have the new version, because the old card
helper stops at a field whose name it doesn't know, and an import can rename the fields there.

1. Check my partner's Styling first, as `tell-same-english-words-apart.md` says under “Moving our cards”. If the card helper takes
   it for an edit, it never gets the line that says why a plural misleads. Mine matched a recorded version on 2026-12-31.
2. Install the release that has PRs 1 and 2, and add or save any word. That renames the fields and updates the cards. It needs no
   full sync.
3. Check in Browse that a card is named “Tricky form 1”. Then sync every device.
4. Once PR 5 is released, open these 7 verbs, and check the box for each one's future: ללמוד, לאכול, ללכת, לשבת, לדעת, לקחת and לתת.
   Where no box shows, pick the verb's Wiktionary entry first.
5. Change אישה to ask for “good women”, נָשִׁים טוֹבוֹת. Its plural ends in ־ים, and only an answer with טוֹבוֹת gets the line that says so.
6. Decide whether מכוניות is worth its card, since the plural is regular. To drop the card, empty both fields, save, and then
   choose Tools › Empty Cards in Anki.
7. Add the numbers after PR 6, so that each starts from its feminine.

11 of my 19 cards get the line that says why with no change: רחוב, שדה תעופה, מלון, אבא, כיסא, שולחן, עיפרון, ציפור, כנף, עיר and דרך.

## Left out

- **ברוכה הבאה and other phrases**, since the rule would be for about one phrase.
- **Asking Claude for tricky forms**, because the rules are free and need no key.
- **The plural of a noun of both genders whose ending misleads**, such as חלונות. Few common nouns are like it, and Wiktionary
  doesn't say which gender people use.
- **Past tenses, commands and forms such as אשתי.** Most follow a pattern that a class teaches, and the rest can be their own words.
