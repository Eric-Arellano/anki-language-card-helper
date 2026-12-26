import type { AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { FIELDS, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import {
  searchByFieldHavingPhrase,
  searchByNoteType,
  searchForAny,
} from '@anki-hebrew/anki/search.ts';
import { senseKeys, sharedSenses } from '@anki-hebrew/card/checks/meanings.ts';
import { meaningsFromHtml } from '@anki-hebrew/card/meanings/html.ts';
import { toComparisonKey } from '@anki-hebrew/hebrew/normalize.ts';
import { fieldHtml, fieldText } from '#lib/anki/notes.ts';

// Another word whose English is this one's, so the Writing card needs a hint to say which word
// it wants. `sharedMeanings` are as this word writes them.
export type SameMeaningNote = {
  noteId: number;
  word: string;
  wordPointed: string;
  sharedMeanings: string[];
  writingHint: string;
};

/** The notes that share a sense with `meanings`, other than the notes for any of `words`. */
export async function findSameMeaningNotes(
  anki: AnkiReadClient,
  meanings: readonly string[],
  words: readonly string[],
): Promise<SameMeaningNote[]> {
  const keys = senseKeys(meanings);
  if (keys.length === 0) return [];

  // The search finds `car` in `car park` too, so the senses are compared once the notes are read.
  const terms = keys.map((key) => searchByFieldHavingPhrase(FIELDS.meanings.name, key));
  const noteIds = await anki('findNotes', {
    query: `${searchByNoteType(NOTE_TYPE)} ${searchForAny(terms)}`,
  });
  if (noteIds.length === 0) return [];

  const wordKeys = words.map(toComparisonKey);
  const notes = await anki('notesInfo', { notes: noteIds });
  return notes
    .filter((note) => !wordKeys.includes(toComparisonKey(fieldText(note, FIELDS.word))))
    .map((note) => ({
      noteId: note.noteId,
      word: fieldText(note, FIELDS.word),
      wordPointed: fieldText(note, FIELDS.wordPointed),
      sharedMeanings: sharedSenses(
        meanings,
        meaningsFromHtml(fieldHtml(note, FIELDS.meanings)).map(({ english }) => english),
      ),
      writingHint: fieldText(note, FIELDS.writingHint),
    }))
    .filter((note) => note.sharedMeanings.length > 0);
}
