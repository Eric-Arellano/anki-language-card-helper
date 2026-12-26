// What asking Claude for suggestions takes and answers with, which the card's
// code builds and reads.

import type { FieldKey, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import type { Example } from '../examples.ts';
import type { Meaning, PrepositionChoice } from '../meanings/line.ts';
import type { LabeledForm } from '../parts-of-speech/forms.ts';

// The fields the dictionary can't fill, which Claude suggests, are the examples and these hints.
export const SUGGESTED_HINTS = [
  'writingHint',
  'readingHint',
] as const satisfies readonly FieldKey[];

// `pointed` may be blank, and then no Reading hint is suggested, since nothing tells the note's
// own entry from its homographs. Only a verb's meanings carry a preposition, and every one of them
// does.
export type SuggestRequest = {
  word: string;
  pointed: string;
  partOfSpeech: PartOfSpeech;
  meanings: Meaning[];
  forms: LabeledForm[];
};

// Examples a row each, and a hint as its textarea holds it. A field is missing where Claude had
// nothing for it, or what it wrote failed a guard.
export type Suggestions = { examples?: Example[] } & Partial<
  Record<(typeof SUGGESTED_HINTS)[number], string>
>;

/**
 * One of the picked entry's definitions. A covered one already has a line, which the learner worded
 * or Claude answered about before, so it is sent only to tell Claude about the word.
 */
export type DefinitionAsked = { english: string } & (
  | { isCovered: true }
  | { isCovered: false; preposition?: PrepositionChoice }
);

// Only a verb's meanings and definitions carry the prepositions the learner chose.
export type MeaningsRequest = {
  partOfSpeech: PartOfSpeech;
  word: string;
  pointed: string;
  /**
   * The meanings on the card whose wording Claude keeps: those the learner worded, and those Claude
   * answered about before. An answer's `fromRowIndex` points into them.
   */
  meanings: Meaning[];
  /**
   * All the picked entry's definitions, which an answer's `fromDefinitionIndices` point into. Empty
   * when no entry is picked.
   */
  dictionaryDefinitions: DefinitionAsked[];
  /** The prepositions a verb's picked entry names for the whole verb, not for any one meaning. */
  dictionaryPrepositions: GovernedPreposition[];
};

export type SuggestedMeaning = {
  english: string;
  /** Present for a verb. */
  preposition?: PrepositionChoice;
  /** The index of the request's row this keeps, or gives another preposition. */
  fromRowIndex?: number;
  /** The indices of the request's `dictionaryDefinitions` this is drawn from, each once. */
  fromDefinitionIndices: number[];
  /** Where this combines definitions, a short wording for each one alone. */
  separately?: { definitionIndex: number; english: string }[];
  /** Why Claude overrode the human's preposition, or which other one fits as well. */
  note?: string;
};

export type MeaningSuggestions = { meanings: SuggestedMeaning[] };
