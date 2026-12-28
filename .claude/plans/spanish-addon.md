# A Spanish add-on, from the same codebase as Hebrew

> **Draft idea, not a commitment.** This captures one conversation, scoped lightly on purpose.
> Nothing here starts until `list-on-ankiweb.md` has landed, and the PRs below are a rough cut to redo then.

## Context

Three friends of mine are learning Spanish. They are AI-proficient and could adapt the app, but
they won't. They would use it if installing it were as easy as the Hebrew add-on will be.

Some of the app carries over to Spanish:
- the editor itself: Wiktionary lookup, the deck check, media, Claude's examples and hints, and
  adding a card with one click;
- gender, drilled through agreement in the Writing answer (*el hacha buena*), since the
  article alone hides it on nouns like *el hacha* and *el agua*;
- a meaning carrying the grammar that belongs to it: a verb's preposition (*pensar en*, *soñar
  con*), and in Spanish its *se* (*acordar*, *acordarse de*) and a noun's gender where it changes
  the meaning (*el cometa*, *la cometa*);
- Unusual variants, for irregular forms (*tener → tengo*);
- the `{{tts}}` voice, on the backs rather than on a Listening card.

Some of it doesn't carry over: niqqud, the homograph picker, root, binyan, the pairing of
infinitive and past tense, and right-to-left text. Spanish is spelled the way it sounds, so the
Reading card becomes plain recognition. For Spanish, the app is a good editor with a few smart
drills, not a deck that drills what Hebrew learners forget. Shared Spanish decks are also
plentiful, so the bar is higher.

### What my old Spanish deck shows

*Palabras nuevas* holds 1,344 words I added in 2022 and 2023, before this app and before AI,
with meanings and examples copied from dictionaries. Nearly every word has a Reading card and
a Writing card. The deck had 26,049 reviews before I stopped in September 2023. I read it
through AnkiConnect on 2026-12-17:

- **Writing is where the work is.** Writing cards failed 8.2% of reviews and Reading
  cards 1.9%. Reading still took 20 of the 46 hours I spent reviewing.
- **Gender was not what I forgot.** Nouns whose ending doesn't give their gender (*la sien*,
  *el puercoespín*) failed Writing 8.1% of the time. Nouns whose ending does give it failed
  9.1%. The cards I failed most were literary words I never needed to say: *piafar*,
  *mullir*, *alborozar*, *vadear*. I graded myself, though, so a wrong article may have passed.
- **I got gender wrong on the cards themselves.** I wrote *el liebre* and *el tea*, and both
  are feminine. One meaning reads *un serpiente*. *El hacha*, *el ancla*, *el alba* and *el
  asa* are feminine nouns, and their article makes them look masculine.
- **Writing prompts were ambiguous.** A Spanish dictionary definition fits several words, so
  I typed a hint like "Empieza con 'r'" on 186 cards. Those cards still failed 9.1%. Long
  definitions of several senses failed most, at 10.6%, and an image alone least, at 6.0%.
- **I typed the grammar by hand, in no fixed form.** I wrote an adjective's feminine five ways
  (*bárbaro/a*, *interreligioso(a)*, *enojón / na*, *gruñón, gruñona*, *apuesto / a*), and a
  verb's *se* and preposition however it came (*resbalar(se)*, *anteponer .. a*). Nearly every
  word has an image, and none has audio.

## Decisions

- **One codebase, and one add-on per language.** Each add-on bundles only its own index, so a
  learner downloads a small file and makes no language choice at Set up. The `aqt` code is shared,
  so a fix to it covers both add-ons. Shipping it twice is my cost, not theirs.
  *Rejected: one add-on with several languages, because it bundles every index or downloads one,
  and adds a choice to the first screen.*
- **It shares the repo and the site, under a name of its own**: "Spanish Card Helper", with its
  pages under `/es/`. The front page, which goes straight to `/he/`, would then ask which language. The
  add-on and any link I share name the language, so a learner who follows one is never asked.
  *Rejected: a coined name, because a plain one says what the app does. Rejected: Starlight's i18n,
  because it serves translations of one set of pages, and Spanish would have pages of its own.*
- **Curated languages only: ones I can check.** *Rejected: a generic any-language add-on, because
  it keeps only the language-neutral layer that many AnkiWeb add-ons already offer, and filling
  grammar for a language I can't read breaks "never guess" and real fixtures.* A plain
  fallback language (word, meanings, examples, media) could come later as one more module.
- **A language seam, built only once Spanish's cards are designed.** Each language supplies its
  text rules, note type, templates, decks, parts of speech with their inputs and checks,
  index builder, Claude prompts and field help. Everything else is shared. The test of the seam:
  Spanish arrives as a new package and a build target, with no `if (language === …)` in shared
  code.
- **Hebrew changes no behaviour** in the prefactor PRs.

## PR 1: Move Hebrew's note type behind a language

- `packages/anki/src/note-type.ts`'s deck, note type and fields become what the Hebrew language
  supplies, and so do the templates and what `set_up.py` creates.

## PR 2: Move Hebrew's parts of speech and checks behind a language

- `packages/card/`'s `parts-of-speech/`, `checks/` and the `CardInputs` union come from the
  language rather than from imports of `@anki-hebrew/hebrew`.

## PR 3: Move Hebrew's prompts, field help and index builder behind a language

- The Claude prompts, `field-help.ts` and the Hebrew parts of `packages/dictionary/`.

## PR 4: Build an add-on per language

- The packaging script, `just package`, takes a language and names the add-on, its menu items and
  its bundled index for it.

## PR 5: The Spanish language package

- The note type and cards from "Card design to try by hand", as my friends' use of the
  hand-made deck revised it, with nouns, verbs and their prepositions, adjectives, and the plain
  parts of speech.
- Fixtures copied from the real kaikki.org Spanish extract.

## PR 6: The Spanish index

- Built from kaikki.org's Spanish JSONL, which is far larger than the Hebrew one, so streamed as
  the hard rules require.
- It keeps what the card design reads: a noun's gender, plurals and counterpart, an adjective's
  forms, each meaning's region, register, *se* and gender, and a verb's forms. It may keep only the forms that differ from
  the regular paradigm, which also bears on the size Open item. Confirm each of these is in the
  extract before designing on it.

## PR 7: The first Spanish release

- To my three friends from GitHub Releases, then AnkiWeb.
- The site gains its `/es/` pages, and its front page asks which language instead of going to
  `/he/`.

## Verification

- After each prefactor PR, the Hebrew add-on behaves exactly as before:
  `pnpm lint && pnpm check && pnpm test`, CI's Screenshots job with no changed images, and
  `just lint && just check && just test`.
- The Spanish add-on sets up the sandbox and runs in it.
- A friend makes a first card without my help.

## Before any code

1. Ask my friends where their new words come from, and what they forget. If their words come
   from a course's list or a frequency list, a shared deck with audio already holds them, and
   this plan stops. If they collect words they meet in reading, class or shows, as I did, no
   shared deck holds those words. Then the editor saves them the work my old deck shows, even if
   all they forget is the word itself.
2. Design the Spanish note type and cards by hand in Anki, starting from "Card design to try by
   hand", and send my friends the deck. See which cards they actually study before
   building the editor for them.

## Card design to try by hand

A draft for step 2 of "Before any code", from what my old deck shows. Wiktionary fills the
grammar and Claude writes the prose, so the learner types neither.

- **One word, one note, as in Hebrew.** Its meanings are short and numbered, and the Writing
  card shows them all, as להגיד's does. A meaning carries the grammar that belongs to it, in a
  pill the Writing front hides: a verb's *se* and preposition (*acordar*: 1. to agree on;
  2. to remember, *se* + *de*), and a noun's article where the gender changes the meaning
  (*cometa*: 1. comet, *el*; 2. kite, *la*). Brackets in a meaning rule out the near-synonym, as
  "to say (not tell a story)" does for להגיד, and Claude suggests them. That does the job my "Empieza
  con…" hints didn't. Where the deck has two words for the same English, the cards name the other one, and the
  form says when Spanish splits an English word, as it does *saber* and *conocer*. Hebrew builds both first, in
  `tell-same-english-words-apart.md`.
- **A noun's word is the noun alone, as dictionaries give it**: *cometa*, *hacha*. Its gender is
  data, and the cards compose the article from it, as Hebrew's compose טוב. So *cometa* stays
  one note, and Wiktionary's gender decides *el hacha*, not an article the learner typed. The
  lookup drops an article the learner types. An article that belongs to a name stays: *El
  Salvador*, *La Paz*.
  *Rejected: the article in the word, as my old deck had it, because el cometa and la cometa
  then make two notes.*
- **Writing only for words the learner wants to say.** Every word gets a Reading card.
  Writing is a choice per word, and the editor suggests leaving it off when Wiktionary labels
  each of the word's meanings literary, archaic or rare. Writing cards get their own subdeck and FSRS preset, as
  Hebrew's do. My old deck spent most of its Writing time on words like *piafar*.
  `choose-cards-per-word.md` builds that choice for Hebrew first.
- **A noun's Writing answer is its article, the noun and the agreeing form of *bueno*,** as
  Hebrew's takes טוב: *la liebre buena*, *el hacha buena*, *el día bueno*.
  *Rejected: the article alone, because el hacha passes without showing it is feminine.*
- **The Writing answer is typed, as in Hebrew, though the case is weaker.** Spanish sound
  settles the spelling less than it seems. It doesn't settle *h*, *b* or *v*, *ll* or *y*, or
  *g* or *j*. In Latin American Spanish it doesn't settle *s*, *c* or *z* either (*cocer*,
  *coser*). Nor does it settle the accents, which change the word (*año*, *ano*; *papá*,
  *papa*). My old deck has *abastacer*, *padacer* and *amanacer*. Typing also grades gender
  where self-grading forgives. It costs time: my typed Hebrew Writing reviews take 12 s at
  the median, and my self-graded Spanish ones took 4.4 s. Because Writing is only for words
  the learner wants to say, the cost falls on words worth spelling right. Setting up should show
  how to type *á* and *ñ* on the learner's keyboard.
  *Rejected: `{{type:nc:…}}`, because it ignores accents.*
- **Gender comes from Wiktionary, and the editor composes the article and *bueno* from it**, as
  Hebrew's composes טוב, so *el liebre* can't happen. Colour on the back mostly repeats the
  article in Spanish, where Hebrew's ה shows no gender. Colour earns its place on nouns whose
  article or ending points the wrong way: *el hacha*, *el día*, *la mano*.
- **The backs show a word's forms, as Hebrew's do.** Wiktionary fills them, so the learner
  types none, and where it gives two (*jabalíes*, *jabalís*) the editor offers both.
  - A noun shows its plural, with the article its gender composes: *pl: las liebres*. The
    plural is where Spanish moves an accent (*el régimen*, *los regímenes*; *el mechón*, *los
    mechones*) or changes a letter (*la cicatriz*, *las cicatrices*). Its *las* also shows the
    gender that *el hacha* hides: *pl: las hachas*. A noun with a counterpart shows it too, as
    כלב shows כלבה: *f: la profetisa*.
  - An adjective's word is its masculine singular, and the backs show the rest: *gruñón*, then
    *f: gruñona*, *m.pl: gruñones*, *f.pl: gruñonas*. One with a single form for both genders
    shows only its plural: *fugaz*, then *pl: fugaces*. Shortened forms (*buen*, *gran*,
    *postrer*) are Unusual variants.
- **A verb's backs show only the forms its infinitive doesn't predict**, from Wiktionary:
  *colar*, then *pres: cuelo*; *caber*, then *pres: quepo*, *pret: cupe*, *fut: cabré*;
  *maldecir*, then *part: maldito*. A regular verb shows none. Neither does a spelling change
  that every verb with its ending shares, like *busqué*. In my old deck, about 40 of 300 verbs
  have forms to show. The editor finds them by comparing Wiktionary's forms with regular ones it
  generates, and it never generates an irregular form itself.
  *Rejected: the full conjugation table, because for nearly every verb it repeats a pattern a
  class teaches once, and Wiktionary's page has it a click away.*
- **The editor suggests those forms as Unusual variants**, along with a plural that breaks the
  rule, like *los regímenes*, so the learner can quiz the ones worth it.
- **A regional meaning shows its region on both cards**: *la charola* (Mexico). On the Writing
  card the region is part of the prompt, because "tray" is *bandeja* elsewhere.
- **No Listening card.** Spanish spelling gives the sound, so hearing one word drills little.
  The backs speak the word and the example through `{{tts}}`. Hearing connected speech is
  `listening-feed.md`'s job.
- **Open:** whether a friend who wants to speak more than write would rather say the answer
  aloud and grade it. Switching is a template change, so the hand-made deck can try both.
- **Open:** what a noun's typed answer holds when its gender changes with the meaning, as
  *cometa*'s does. The meanings' article pills already quiz the gender, so the answer may be the
  noun alone.
- **Open:** whether the *el* of *el hacha* comes from a stress rule in the Spanish text rules,
  or from Wiktionary.
- **Open:** whether the Reading front shows the noun with its article (*la liebre*), so every
  review shows the gender, though Hebrew's shows the word alone. A noun like *cometa* would still
  show bare.
- **Open:** whether a sense that takes an indirect object, like *gustar* (*me resbala lo que
  piensen*), needs a marker of its own, or Claude's example is enough.

## Open

- **Open:** whether the Spanish index fits in an add-on at a reasonable size, or needs trimming.
- **Open:** how the site gives each language its own title, sidebar and search: a Starlight build
  per language, joined in `_site/`, or one build whose route middleware picks them by path. The
  URLs are the same either way.
