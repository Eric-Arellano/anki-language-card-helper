import { join } from 'node:path';

export type DictionaryPaths = { source: string; index: string };

/** Where the dictionary and its index sit in `directory`. */
export function dictionaryPaths(directory: string): DictionaryPaths {
  return {
    source: join(directory, 'kaikki.org-dictionary-Hebrew.jsonl'),
    index: join(directory, 'hebrew.sqlite'),
  };
}

// `data/` at the repo's root, relative to this package's directory, where pnpm runs `build-index`.
// The human downloads the source, and `pnpm build-index` builds the index from it.
export const DICTIONARY_PATHS = dictionaryPaths('../../data');
