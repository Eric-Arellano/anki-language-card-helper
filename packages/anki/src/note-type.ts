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

// Writing and variant cards land in its `Hebrew::Writing` subdeck through Deck Override on those card
// types in Anki, so they get their own FSRS preset. The add-on's `set_up.py` makes both decks.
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

// An adverb never changes form, so it has no unusual one to quiz.
const PARTS_OF_SPEECH_WITH_VARIANTS = PARTS_OF_SPEECH.filter(
  (partOfSpeech) => partOfSpeech !== 'adverb',
);

// The editor shows fields by what they are for, in this order, rather than in Anki's flat order.
export const FIELD_GROUPS = [
  'Grammar',
  'Hints and examples',
  'Unusual variants',
  'Comments',
] as const;

export type FieldGroup = (typeof FIELD_GROUPS)[number];

// `label` is the editor's name for the field, wherever it names one, because Anki's names are
// terse. `shownFor` is the parts of speech for which the editor shows the field as a textarea. A shown
// field needs a group to appear in.
//
// The rest is how Anki's own editor shows the field. `description` is its placeholder, on one line
// that cuts off what doesn't fit. Anki puts it in a quoted CSS string, so a straight double quote
// would blank it. One that doesn't start with “Optional.” is for a field the card helper requires or
// fills in.
// *Rejected: “optional” in the field's name, because the templates and the code use the name.*
export type Field = {
  name: string;
  label: string;
  description: string;
  rtl?: boolean;
  collapsed?: boolean;
} & ({ shownFor: readonly [] } | { shownFor: readonly PartOfSpeech[]; group: FieldGroup });

// A field shown for no part of speech is sent to Anki as composition fills it, which is blank
// unless it comes from an input:
// - `Word`, `Word pointed` and `Meanings` are written by the inputs, so a second place to edit
//   them would only let the two drift apart.
// - `Images` and `Audio` hold what the human attaches in the editor's Media section.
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
    label: 'Word, without niqqud',
    shownFor: [],
    description: 'Without niqqud. For a verb, the infinitive.',
    rtl: true,
  },
  wordPointed: {
    name: 'Word pointed',
    label: 'Word, with niqqud',
    shownFor: [],
    description: 'Optional. The same word with niqqud, like כֶּלֶב',
    rtl: true,
  },
  meanings: {
    name: 'Meanings',
    label: 'Meanings',
    shownFor: [],
    description: 'In English, like “dog”',
  },
  writingHint: {
    name: 'Writing hint',
    shownFor: PARTS_OF_SPEECH,
    group: 'Hints and examples',
    label: 'Writing hint',
    description: 'Optional. Tells apart Hebrew words that share English',
  },
  readingHint: {
    name: 'Reading hint',
    shownFor: PARTS_OF_SPEECH,
    group: 'Hints and examples',
    label: 'Reading hint',
    description: 'Optional. A Hebrew phrase, if the spelling is unclear',
    rtl: true,
  },
  images: {
    name: 'Images',
    label: 'Images',
    shownFor: [],
    description: 'Optional. Paste a picture of the word.',
  },
  audio: {
    name: 'Audio',
    label: 'Audio',
    shownFor: [],
    description: 'Optional. If blank, Anki reads the word aloud.',
  },
  examples: {
    name: 'Examples',
    shownFor: PARTS_OF_SPEECH,
    group: 'Hints and examples',
    label: 'Examples',
    description: 'Optional. A Hebrew sentence, then its English.',
    rtl: true,
  },
  comments: {
    name: 'Comments',
    shownFor: PARTS_OF_SPEECH,
    group: 'Comments',
    label: 'Comments',
    description: 'Optional. Shows only with the answer.',
  },
  variant1Prompt: {
    name: 'Variant 1 prompt',
    shownFor: PARTS_OF_SPEECH_WITH_VARIANTS,
    group: 'Unusual variants',
    label: 'Variant 1: English prompt',
    description: 'Optional. An unusual form, like “good tables”',
  },
  variant1Answer: {
    name: 'Variant 1 answer',
    shownFor: PARTS_OF_SPEECH_WITH_VARIANTS,
    group: 'Unusual variants',
    label: 'Variant 1: Hebrew answer, with niqqud',
    description: 'Optional. That form with niqqud. Blank means no card.',
    rtl: true,
  },
  variant2Prompt: {
    name: 'Variant 2 prompt',
    shownFor: PARTS_OF_SPEECH_WITH_VARIANTS,
    group: 'Unusual variants',
    label: 'Variant 2: English prompt',
    description: 'Optional. A second unusual form, in English',
  },
  variant2Answer: {
    name: 'Variant 2 answer',
    shownFor: PARTS_OF_SPEECH_WITH_VARIANTS,
    group: 'Unusual variants',
    label: 'Variant 2: Hebrew answer, with niqqud',
    description: 'Optional. That form with niqqud. Blank means no card.',
    rtl: true,
  },
  answer: {
    name: 'Answer',
    label: 'Answer to type, without niqqud',
    shownFor: [],
    description: 'What you type on the Writing card, like כלב טוב',
    rtl: true,
    collapsed: true,
  },
  answerPointed: {
    name: 'Answer pointed',
    label: 'Answer to type, with niqqud',
    shownFor: [],
    description: 'The answer with niqqud, like כֶּלֶב טוֹב',
    rtl: true,
    collapsed: true,
  },
  partOfSpeech: {
    name: 'Part of speech',
    label: 'Part of speech',
    shownFor: [],
    description: 'Like noun, verb, or adjective',
    collapsed: true,
  },
  gender: {
    name: 'Gender',
    label: 'Gender',
    shownFor: [],
    description: 'For a noun: m, f, or mf',
    collapsed: true,
  },
  forms: {
    name: 'Forms',
    // A preposition's are typed by hand, only where the human wants them.
    // *Rejected: a grid filled from Wiktionary's suffix tables, because the deck grows vocabulary
    // while those endings are grammar learned elsewhere, and most prepositions have no table.*
    shownFor: ['preposition', 'other'],
    group: 'Grammar',
    label: 'Other forms',
    description: 'One per line, like “plural: כְּלָבִים”',
    collapsed: true,
  },
  binyan: {
    name: 'Binyan',
    label: 'Binyan',
    shownFor: [],
    description: "For a verb, like pa'al or hitpa'el",
    collapsed: true,
  },
  root: {
    name: 'Root',
    label: 'Root',
    shownFor: [],
    description: 'Optional. Like ה־ל־ך',
    collapsed: true,
  },
} as const satisfies Record<string, Field>;

// Each variant prompt, which holds images after its text, and the answer that gates its card: the
// template shows a variant only once its answer is filled, so a prompt may be only an image.
export const VARIANT_ANSWERS = {
  variant1Prompt: 'variant1Answer',
  variant2Prompt: 'variant2Answer',
} as const satisfies Partial<Record<FieldKey, FieldKey>>;

export type VariantPrompt = keyof typeof VARIANT_ANSWERS;

export function isVariantPrompt(key: FieldKey): key is VariantPrompt {
  return Object.hasOwn(VARIANT_ANSWERS, key);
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

/** The editor's name for the field Anki names `name`, or `name` itself for one not in `FIELDS`. */
export function fieldLabelNamed(name: string): string {
  const key = fieldKeyNamed(name);
  return key === undefined ? name : FIELDS[key].label;
}

// The fields that hold English, which reads left to right even when a line starts with a Hebrew
// word, as a note on כלב might. The rest hold Hebrew, or an example's Hebrew and its English.
export const ENGLISH_FIELDS: ReadonlySet<FieldKey> = new Set([
  'meanings',
  'writingHint',
  'partOfSpeech',
  'gender',
  'binyan',
  'variant1Prompt',
  'variant2Prompt',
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

type ShownFieldGroup = { group: FieldGroup; fields: FieldKey[] };

/** The fields the editor shows for `partOfSpeech`, by group, each in `liveFieldNames`' order. */
export function shownFieldGroups(
  liveFieldNames: readonly string[],
  partOfSpeech: PartOfSpeech,
): ShownFieldGroup[] {
  const shown = liveFieldNames.flatMap((name): [FieldKey, FieldGroup][] => {
    const key = fieldKeyNamed(name);
    if (key === undefined) return [];
    const field: Field = FIELDS[key];
    return 'group' in field && field.shownFor.includes(partOfSpeech) ? [[key, field.group]] : [];
  });
  return FIELD_GROUPS.map((group) => ({
    group,
    fields: shown.filter(([, fieldGroup]) => fieldGroup === group).map(([key]) => key),
  })).filter(({ fields }) => fields.length > 0);
}
