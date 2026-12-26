// Our `/api/dictionary/` endpoint: the browser's one way to ask the index.

import type { QueryEntries } from '@anki-hebrew/dictionary/entries.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { spellingReadings } from '@anki-hebrew/dictionary/readings.ts';
import { AddonError, postJsonForReply } from '#lib/api/http.ts';

/** The index, asked through our route, for `lookUp` to look words up in. */
export const dictionaryIndex: QueryEntries = (query) =>
  postJsonForReply('/api/dictionary/entries', query);

/**
 * Each way Wiktionary reads `spelling` aloud, pointed. None without the dictionary, which the
 * editor's word section says is missing.
 */
export async function fetchReadings(spelling: string): Promise<string[]> {
  try {
    return spellingReadings(await lookUp(spelling, dictionaryIndex), spelling);
  } catch (error) {
    if (error instanceof AddonError && error.status === 503) return [];
    throw error;
  }
}
