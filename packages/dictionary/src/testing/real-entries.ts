import candidates from '@anki-hebrew/tests/fixtures/dictionary/candidates.json' with {
  type: 'json',
};
import type { DictionaryCandidate } from '../types.ts';

type EntryOf<P extends 'noun' | 'verb' | 'adjective'> = Extract<
  DictionaryCandidate,
  { partOfSpeech: P }
>;

/** The entry titled `title`, as `lookUp` answers with it from the fixture dictionary. */
export function realEntry<P extends 'noun' | 'verb' | 'adjective'>(
  title: string,
  partOfSpeech: P,
  // For a title with several entries of `partOfSpeech`. Otherwise the first.
  pointed?: string,
): EntryOf<P> {
  const entry = (candidates as DictionaryCandidate[]).find(
    (candidate): candidate is EntryOf<P> =>
      candidate.title === title &&
      candidate.partOfSpeech === partOfSpeech &&
      (pointed === undefined || candidate.pointed === pointed),
  );
  if (entry === undefined) throw new Error(`No ${partOfSpeech} titled ${title} in candidates.json`);
  return entry;
}
