// Finds Hebrew words by their English, through the definitions Wiktionary gives them.

import { hasHebrewLetters, hasLatinLetters } from '@anki-hebrew/hebrew/letters.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/normalize.ts';
import { toCandidates } from './candidate.ts';
import { type QueryEntries, rowsFiledUnder, uniqueEntries } from './entries.ts';
import { mentionedKeys, senseKeys } from './senses.ts';
import type { DictionaryCandidate } from './types.ts';

/** How a definition gives some English: as one whole sense, or only as part of what it says. */
export type EnglishFit = 'sense' | 'mention';

/** The keys the index files a definition's entry under, for its English. */
export function englishKeysOf(definition: string): string[] {
  return toEnglishKeys([...senseKeys([definition]), ...mentionedKeys(definition)]);
}

/** How `definition` gives `english`, or `undefined` when it doesn't. */
export function englishFit(definition: string, english: string): EnglishFit | undefined {
  const [key] = toEnglishKeys(senseKeys([english]));
  if (key === undefined) return undefined;
  if (toEnglishKeys(senseKeys([definition])).includes(key)) return 'sense';
  return toEnglishKeys(mentionedKeys(definition)).includes(key) ? 'mention' : undefined;
}

// A definition may quote Hebrew, which must not find its entry as if it spelled the word.
function toEnglishKeys(senses: readonly string[]): string[] {
  return senses
    .filter((sense) => hasLatinLetters(sense) && !hasHebrewLetters(sense))
    .map(toLookupKey);
}

/**
 * Every lemma with a definition that gives any of `spellings`, in the dictionary's order. A common
 * word is mentioned by many, so the caller puts them in order and shows a few.
 */
export async function lookUpEnglish(
  spellings: readonly string[],
  queryEntries: QueryEntries,
): Promise<DictionaryCandidate[]> {
  const keys = toEnglishKeys(senseKeys(spellings));
  return toCandidates(queryEntries, uniqueEntries(await rowsFiledUnder(queryEntries, 'key', keys)));
}
