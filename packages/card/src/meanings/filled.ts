import { isBlankMeaning, type Meaning, type MeaningLine, meaningsOnCard } from './line.ts';

export type Lines<T> = readonly [T, ...T[]];

// Each meaning trimmed, in the order the learner typed them. There is always a first one.
export type Meanings = Lines<{ english: string }>;

// Each with its preposition, where the learner chose one.
export type VerbMeanings = Lines<Meaning>;

/** Each meaning on the card with English, trimmed, leaving out blank rows. */
export function filledMeanings(lines: readonly MeaningLine[]): Meaning[] {
  return meaningsOnCard(lines)
    .filter((meaning) => !isBlankMeaning(meaning))
    .map((meaning) => ({ ...meaning, english: meaning.english.trim() }));
}

/** The filled meanings' English alone, or `undefined` while there is none. */
export function completeMeanings(lines: readonly MeaningLine[]): Meanings | undefined {
  const [first, ...rest] = filledMeanings(lines).map(({ english }) => ({ english }));
  return first && [first, ...rest];
}

/** The filled meanings with any prepositions chosen, or `undefined` while there is none. */
export function completeVerbMeanings(lines: readonly MeaningLine[]): VerbMeanings | undefined {
  const [first, ...rest] = filledMeanings(lines);
  return first && [first, ...rest];
}
