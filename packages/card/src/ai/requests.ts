// What asking Claude for suggestions takes and answers with, which the card's
// code builds and reads.

import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import type { Example } from '../examples.ts';
import type { Meaning, PrepositionChoice } from '../meanings/line.ts';
import type { LabeledForm } from '../parts-of-speech/forms.ts';

// `wordPointed` may be blank. Only a verb's meanings carry a preposition, and every one of them does.
export type SuggestRequest = {
  word: string;
  wordPointed: string;
  partOfSpeech: PartOfSpeech;
  meanings: Meaning[];
  forms: LabeledForm[];
  /** What the card already has, which Claude adds to. */
  examples: Example[];
};

// The examples are missing where Claude had none, or every one it wrote failed a guard.
export type Suggestions = { examples?: Example[] };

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
  wordPointed: string;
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
  /** For a row, wording that Claude thinks is better than the learner's. */
  rewording?: string;
  /**
   * The indices of the request's `dictionaryDefinitions` this is drawn from, each once. For a row, those
   * that say nothing it doesn't.
   */
  fromDefinitionIndices: number[];
  /** Where this combines definitions, a short wording for each one alone. */
  separately?: { definitionIndex: number; english: string }[];
  /** What to search for to find a picture, and whether that beats searching for the English. */
  imageSearch?: { phrase: string; replacesEnglish: boolean };
  /** Why Claude overrode the human's preposition, or which other one fits as well. */
  note?: string;
};

export type MeaningSuggestions = { meanings: SuggestedMeaning[] };
