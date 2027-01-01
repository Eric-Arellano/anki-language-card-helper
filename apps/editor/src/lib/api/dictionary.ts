// Our `/api/dictionary/` endpoint: the browser's one way to ask the index.

import {
  type HomographSearch,
  homographsOf,
  NOTHING_FOUND,
  type SpelledWord,
} from '@anki-hebrew/card/reading-hint/homographs.ts';
import type { QueryEntries } from '@anki-hebrew/dictionary/entries.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { spellingReadings } from '@anki-hebrew/dictionary/readings.ts';
import type { DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { AddonError, postJsonForReply } from '#lib/api/http.ts';

/** The index, asked through our route, for `lookUp` to look words up in. */
export const dictionaryIndex: QueryEntries = (query) =>
  postJsonForReply('/api/dictionary/entries', query);

/** Each way Wiktionary reads `spelling` aloud, pointed. None without the dictionary. */
export function fetchReadings(spelling: string): Promise<string[]> {
  return fromLookup(spelling, (lookup) => spellingReadings(lookup, spelling), []);
}

/** The other words `note`'s spelling could be. None without the dictionary. */
export function fetchHomographs(note: SpelledWord): Promise<HomographSearch> {
  return fromLookup(note.word, (lookup) => homographsOf(lookup, note), NOTHING_FOUND);
}

// A missing dictionary gives nothing rather than an error, since the editor's word section already
// says that it is missing.
async function fromLookup<T>(
  word: string,
  read: (lookup: DictionaryLookup) => T,
  nothing: T,
): Promise<T> {
  try {
    return read(await lookUp(word, dictionaryIndex));
  } catch (error) {
    if (error instanceof AddonError && error.status === 503) return nothing;
    throw error;
  }
}
