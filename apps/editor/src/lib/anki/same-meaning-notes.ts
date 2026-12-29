import type { AnkiReadClient, NoteInfo } from '@anki-hebrew/anki/client.ts';
import { FIELDS, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import {
  searchByFieldHavingPhrase,
  searchByNoteType,
  searchForAny,
} from '@anki-hebrew/anki/search.ts';
import { meaningsFromHtml } from '@anki-hebrew/card/meanings/html.ts';
import { asidesTellApart, senseKeys, sharedSenses } from '@anki-hebrew/dictionary/senses.ts';
import { toComparisonKey } from '@anki-hebrew/hebrew/normalize.ts';
import { fieldHtml, fieldText } from '#lib/anki/notes.ts';

// Another word whose English is this one's, so the Writing card needs a hint to say which word
// it wants, unless an aside in this word's meanings already does. `sharedMeanings` are as this word
// writes them, and `theirMeanings` are the same ones in full, as the other word does.
export type SameMeaningNote = {
  noteId: number;
  word: string;
  wordPointed: string;
  sharedMeanings: string[];
  theirMeanings: string[];
  toldApartByAsides: boolean;
  writingHint: string;
};

function meaningsOf(note: NoteInfo): string[] {
  return meaningsFromHtml(fieldHtml(note, FIELDS.meanings)).map(({ english }) => english);
}

/** The notes that share a sense with `meanings`. */
export async function notesSharingMeaning(
  anki: AnkiReadClient,
  meanings: readonly string[],
): Promise<NoteInfo[]> {
  const keys = senseKeys(meanings);
  if (keys.length === 0) return [];

  // The search finds `car` in `car park` too, so the senses are compared once the notes are read.
  // It leaves out a verb's `to`, which `to walk, go` doesn't repeat before `go`.
  const phrases = new Set(keys.map((key) => key.replace(/^to /, '')));
  const terms = [...phrases].map((phrase) =>
    searchByFieldHavingPhrase(FIELDS.meanings.name, phrase),
  );
  const noteIds = await anki('findNotes', {
    query: `${searchByNoteType(NOTE_TYPE)} ${searchForAny(terms)}`,
  });
  if (noteIds.length === 0) return [];

  const notes = await anki('notesInfo', { notes: noteIds });
  return notes.filter((note) => sharedSenses(meanings, meaningsOf(note)).length > 0);
}

/** The notes that share a sense with `meanings`, other than the notes for any of `words`. */
export async function findSameMeaningNotes(
  anki: AnkiReadClient,
  meanings: readonly string[],
  words: readonly string[],
): Promise<SameMeaningNote[]> {
  const wordKeys = words.map(toComparisonKey);
  return (await notesSharingMeaning(anki, meanings))
    .filter((note) => !wordKeys.includes(toComparisonKey(fieldText(note, FIELDS.word))))
    .map((note) => {
      const theirs = meaningsOf(note);
      return {
        noteId: note.noteId,
        word: fieldText(note, FIELDS.word),
        wordPointed: fieldText(note, FIELDS.wordPointed),
        sharedMeanings: sharedSenses(meanings, theirs),
        theirMeanings: theirs.filter((meaning) => sharedSenses([meaning], meanings).length > 0),
        toldApartByAsides: asidesTellApart(meanings, theirs),
        writingHint: fieldText(note, FIELDS.writingHint),
      };
    });
}
