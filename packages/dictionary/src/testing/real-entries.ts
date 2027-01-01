import entries from '@anki-hebrew/tests/fixtures/dictionary/entries.json' with { type: 'json' };
import type { DictionaryEntry } from '../types.ts';

type EntryOf<P extends 'noun' | 'verb' | 'adjective'> = Extract<
  DictionaryEntry,
  { partOfSpeech: P }
>;

/** The entry titled `title`, as `lookUp` answers with it from the fixture dictionary. */
export function realEntry<P extends 'noun' | 'verb' | 'adjective'>(
  title: string,
  partOfSpeech: P,
  // For a title with several entries of `partOfSpeech`. Otherwise the first.
  pointed?: string,
): EntryOf<P> {
  const found = realEntries(title, partOfSpeech).find(
    (entry: DictionaryEntry) => pointed === undefined || entry.pointed === pointed,
  );
  if (found === undefined) throw new Error(`No ${partOfSpeech} titled ${title} in entries.json`);
  return found;
}

/** Every entry titled `title`, in Wiktionary's order. */
export function realEntries<P extends 'noun' | 'verb' | 'adjective'>(
  title: string,
  partOfSpeech: P,
): EntryOf<P>[] {
  return (entries as DictionaryEntry[]).filter(
    (entry): entry is EntryOf<P> => entry.title === title && entry.partOfSpeech === partOfSpeech,
  );
}
