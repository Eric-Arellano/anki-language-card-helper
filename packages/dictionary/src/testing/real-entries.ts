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
  const entry = realEntries(title, partOfSpeech).find(
    (candidate: DictionaryCandidate) => pointed === undefined || candidate.pointed === pointed,
  );
  if (entry === undefined) throw new Error(`No ${partOfSpeech} titled ${title} in candidates.json`);
  return entry;
}

/** Every entry titled `title`, in Wiktionary's order. */
export function realEntries<P extends 'noun' | 'verb' | 'adjective'>(
  title: string,
  partOfSpeech: P,
): EntryOf<P>[] {
  return (candidates as DictionaryCandidate[]).filter(
    (candidate): candidate is EntryOf<P> =>
      candidate.title === title && candidate.partOfSpeech === partOfSpeech,
  );
}
