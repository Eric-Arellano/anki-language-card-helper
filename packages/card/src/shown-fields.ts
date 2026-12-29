// Which fields the editor shows as fields of their own, for a learner to type in. The inputs, such as
// the word, its meanings and a noun's gender, write the rest, because a second place to edit those
// would let the two drift apart. The Media section fills `Images` and `Audio`.

import { type FieldKey, PARTS_OF_SPEECH, type PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';

// An adverb never changes form, so it has no unusual one to quiz.
const PARTS_OF_SPEECH_WITH_VARIANTS = PARTS_OF_SPEECH.filter(
  (partOfSpeech) => partOfSpeech !== 'adverb',
);

/** The parts of speech that each field shows for, in the order of `FIELDS`. */
export const SHOWN_FOR = {
  writingHint: PARTS_OF_SPEECH,
  readingHint: PARTS_OF_SPEECH,
  examples: PARTS_OF_SPEECH,
  comments: PARTS_OF_SPEECH,
  variant1Prompt: PARTS_OF_SPEECH_WITH_VARIANTS,
  variant1Answer: PARTS_OF_SPEECH_WITH_VARIANTS,
  variant2Prompt: PARTS_OF_SPEECH_WITH_VARIANTS,
  variant2Answer: PARTS_OF_SPEECH_WITH_VARIANTS,
  // Nouns, verbs and adjectives have inputs that write theirs. A preposition's are typed by hand, only
  // where the human wants them.
  // *Rejected: a grid filled from Wiktionary's suffix tables, because the deck grows vocabulary
  // while those endings are grammar learned elsewhere, and most prepositions have no table.*
  forms: ['preposition', 'other'],
} as const satisfies Partial<Record<FieldKey, readonly PartOfSpeech[]>>;

export type ShownField = keyof typeof SHOWN_FOR;

export const SHOWN_FIELDS = Object.keys(SHOWN_FOR) as ShownField[];

/** The fields the editor shows for `partOfSpeech`, or none until there is one. */
export function fieldsShownFor(partOfSpeech: PartOfSpeech | undefined): ShownField[] {
  if (partOfSpeech === undefined) return [];
  return SHOWN_FIELDS.filter((field) =>
    (SHOWN_FOR[field] as readonly PartOfSpeech[]).includes(partOfSpeech),
  );
}
