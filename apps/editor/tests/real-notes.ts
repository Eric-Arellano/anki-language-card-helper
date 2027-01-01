import { noteInfo, realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';

/** The fixture note whose `Word` is `word`, as `readNote` answers with it. */
export function loadedNote(word: string): LoadedNote {
  const { noteId, mod } = noteInfo(word);
  return { noteId, mod, fields: realNote(word) };
}

/**
 * כלב with the part of speech and pointed answer the fixture predates filled in, as the app saves
 * it, and `fields` over it.
 */
export function kelevNote(fields: Record<string, string> = {}): LoadedNote {
  const note = loadedNote('כלב');
  return {
    ...note,
    fields: {
      ...note.fields,
      'Part of speech': 'noun',
      'Answer pointed': 'כֶּלֶב טוֹב',
      ...fields,
    },
  };
}
