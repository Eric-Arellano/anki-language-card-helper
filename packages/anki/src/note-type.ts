// The one deck and note type this tool makes cards for.
//
// The fields are edited here, and the card templates and the Styling in Anki, where
// `pnpm snapshot-note-type` then records them in `note-type/`. After either, `note-type.test.ts`
// writes the add-on's `note-type.json`, from which the add-on makes and updates a learner's note type.
// Renaming a field also requires renaming it in Anki and in `tests/fixtures/anki/`.
//
// **Open:** how a new field or card type reaches learners. The add-on never adds one, because Anki
// would then ask for a full sync, and it refuses to save while the fields disagree. A deck shared
// after a field is added or reordered also arrives with a second note type, `Hebrew+`, unless the
// learner turns on Anki's option to merge note types. Decide with the first change that needs it,
// starting with whether that option is enough.

// Writing cards and those for tricky forms land in its `Hebrew::Writing` subdeck through Deck
// Override on those card types in Anki, so they get their own FSRS preset. The add-on's `set_up.py`
// makes both decks.
// *Rejected: the Hebrew name עברית, because Anki shows `עברית::Writing` reversed.*
export const DECK = 'Hebrew';
export const NOTE_TYPE = 'Hebrew';
export const TAGS: readonly string[] = [];

export const PARTS_OF_SPEECH = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'preposition',
  'phrase',
  'other',
] as const;

export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];

// The ones with no inputs of their own, beyond the word and its meanings.
export type PlainPartOfSpeech = Extract<
  PartOfSpeech,
  'adverb' | 'preposition' | 'phrase' | 'other'
>;

// How Anki's own editor shows each field. `description` is its placeholder, on one line that cuts off
// what doesn't fit. Anki puts it in a quoted CSS string, so a straight double quote would blank it. One
// that doesn't start with “Optional.” is for a field the card helper requires or fills in.
// *Rejected: “optional” in the field's name, because the templates and the code use the name.*
export type Field = {
  name: string;
  description: string;
  rtl?: boolean;
  collapsed?: boolean;
};

// What some of the fields hold:
// - `Part of speech` is the `PartOfSpeech` value, lowercase as the type spells it, so the app can
//   tell what kind of word a note is without inferring it from `Gender` and `Binyan`.
//   *Rejected: a `pos::` tag, because the app reads and drift-checks fields.*
// - `Answer` is composed entirely, so the human can't drift from the form the
//   Writing card checks the typed answer against. That card's front says what to type, from
//   the note type's Styling (`.what-to-type`) by part of speech and binyan, so changing what an
//   answer holds means changing the Styling too. `Answer pointed` is it with niqqud, which the
//   backs show, and is composed entirely too.
// - A noun's `Gender`, a verb's `Binyan`, and the `Forms` and `Root` of nouns, verbs and adjectives
//   are written entirely by their inputs. Wiktionary gives a root for about half of nouns and
//   adjectives: the rest are loanwords, but also native words like כלב and ספר, so a blank `Root`
//   says nothing about the word.
//
// In Anki's order: what a person edits comes first, and what the card helper fills in goes last,
// collapsed.
export const FIELDS = {
  word: {
    name: 'Word',
    description: 'Without niqqud. For a verb, the infinitive.',
    rtl: true,
  },
  wordPointed: {
    name: 'Word pointed',
    description: 'Optional. The same word with niqqud, like כֶּלֶב',
    rtl: true,
  },
  meanings: {
    name: 'Meanings',
    description: 'In English, like “dog”',
  },
  writingHint: {
    name: 'Writing hint',
    description: 'Optional. Tells apart Hebrew words that share English',
  },
  readingHint: {
    name: 'Reading hint',
    description: 'Optional. Tells apart Hebrew words spelled the same',
  },
  images: {
    name: 'Images',
    description: 'Optional. Paste a picture of the word.',
  },
  audio: {
    name: 'Audio',
    description: 'Optional. If blank, Anki reads the word aloud.',
  },
  examples: {
    name: 'Examples',
    description: 'Optional. A Hebrew sentence, then its English.',
    rtl: true,
  },
  comments: {
    name: 'Comments',
    description: 'Optional. Shows only with the answer.',
  },
  trickyForm1Prompt: {
    name: 'Tricky form 1 prompt',
    description: 'Optional. A tricky form, like “good tables”',
  },
  trickyForm1Answer: {
    name: 'Tricky form 1 answer',
    description: 'Optional. That form with niqqud. Blank means no card.',
    rtl: true,
  },
  trickyForm2Prompt: {
    name: 'Tricky form 2 prompt',
    description: 'Optional. A second tricky form, in English',
  },
  trickyForm2Answer: {
    name: 'Tricky form 2 answer',
    description: 'Optional. That form with niqqud. Blank means no card.',
    rtl: true,
  },
  answer: {
    name: 'Answer',
    description: 'What you type on the Writing card, like כלב טוב',
    rtl: true,
    collapsed: true,
  },
  answerPointed: {
    name: 'Answer pointed',
    description: 'The answer with niqqud, like כֶּלֶב טוֹב',
    rtl: true,
    collapsed: true,
  },
  partOfSpeech: {
    name: 'Part of speech',
    description: 'Like noun, verb, or adjective',
    collapsed: true,
  },
  gender: {
    name: 'Gender',
    description: 'For a noun: m, f, or mf',
    collapsed: true,
  },
  forms: {
    name: 'Forms',
    description: 'One per line, like “plural: כְּלָבִים”',
    collapsed: true,
  },
  binyan: {
    name: 'Binyan',
    description: "For a verb, like pa'al or hitpa'el",
    collapsed: true,
  },
  root: {
    name: 'Root',
    description: 'Optional. Like ה־ל־ך',
    collapsed: true,
  },
} as const satisfies Record<string, Field>;

// Each tricky form prompt, which holds images after its text, and the answer that gates its card: the
// template shows a tricky form only once its answer is filled, so a prompt may be only an image.
export const TRICKY_FORM_ANSWERS = {
  trickyForm1Prompt: 'trickyForm1Answer',
  trickyForm2Prompt: 'trickyForm2Answer',
} as const satisfies Partial<Record<FieldKey, FieldKey>>;

export type TrickyFormPrompt = keyof typeof TRICKY_FORM_ANSWERS;

export function isTrickyFormPrompt(key: FieldKey): key is TrickyFormPrompt {
  return Object.hasOwn(TRICKY_FORM_ANSWERS, key);
}

export type FieldKey = keyof typeof FIELDS;

/** Field values keyed by `FIELDS` key; a field left out is blank. */
export type FieldValues = Partial<Record<FieldKey, string>>;

const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];

export const FIELD_NAMES: readonly string[] = FIELD_KEYS.map((key) => FIELDS[key].name);

/** Each field as Anki's own editor shows it, in order. */
export const ANKI_FIELDS = FIELD_KEYS.map((key) => {
  const { name, description, rtl = false, collapsed = false }: Field = FIELDS[key];
  return { name, description, rtl, collapsed };
});

const KEY_BY_NAME = new Map<string, FieldKey>(FIELD_KEYS.map((key) => [FIELDS[key].name, key]));

/** The key of the field Anki names `name`, or `undefined` for a field not in `FIELDS`. */
export function fieldKeyNamed(name: string): FieldKey | undefined {
  return KEY_BY_NAME.get(name);
}

// The fields that hold English, which reads left to right even when a line starts with a Hebrew
// word, as a note on כלב might. The rest hold Hebrew, or an example's Hebrew and its English.
export const ENGLISH_FIELDS: ReadonlySet<FieldKey> = new Set([
  'meanings',
  'writingHint',
  'partOfSpeech',
  'gender',
  'binyan',
  'trickyForm1Prompt',
  'trickyForm2Prompt',
  'comments',
]);

/** Every field, keyed by its Anki name as `addNote` takes it, blank where `valueFor` has none. */
export function toAnkiFields(
  valueFor: (key: FieldKey) => string | undefined,
): Record<string, string> {
  return Object.fromEntries(FIELD_KEYS.map((key) => [FIELDS[key].name, valueFor(key) ?? '']));
}

/** `fields`, keyed by Anki name as `notesInfo` gives them, undoing `toAnkiFields`. */
export function fromAnkiFields(fields: Readonly<Record<string, string>>): FieldValues {
  return Object.fromEntries(
    FIELD_KEYS.flatMap((key) => {
      const { name } = FIELDS[key];
      return Object.hasOwn(fields, name) ? [[key, fields[name]]] : [];
    }),
  );
}
