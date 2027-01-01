import type { AnkiReadClient, NoteInfo } from '@anki-hebrew/anki/client.ts';
import { FIELDS, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import {
  searchByFieldHavingPhrase,
  searchByNoteType,
  searchForAny,
} from '@anki-hebrew/anki/search.ts';
import { meaningsFromHtml } from '@anki-hebrew/card/meanings/html.ts';
import type { DeckNote } from '@anki-hebrew/card/meanings/other-notes.ts';
import { senseKeys, sharedSenses } from '@anki-hebrew/dictionary/senses.ts';
import { toComparisonKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { fieldHtml, fieldText } from '#lib/anki/notes.ts';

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

/**
 * The notes that share a sense with `meanings`, and those that share one with a meaning of theirs that
 * does, in the order they were made. So `car` finds a note for `car, vehicle`, and then one for
 * `vehicle`, which the first has to name.
 */
export async function findSameMeaningNotes(
  anki: AnkiReadClient,
  meanings: readonly string[],
): Promise<DeckNote[]> {
  const directMatches = await notesSharingMeaning(anki, meanings);
  const searchedKeys = senseKeys(meanings);
  const sensesOfMatches = senseKeys(
    directMatches
      .flatMap(meaningsOf)
      .filter((theirs) => sharedSenses([theirs], meanings).length > 0),
  ).filter((key) => !searchedKeys.includes(key));
  const indirectMatches = await notesSharingMeaning(anki, sensesOfMatches);
  const found = new Map([...directMatches, ...indirectMatches].map((note) => [note.noteId, note]));
  return [...found.values()]
    .toSorted((a, b) => a.noteId - b.noteId)
    .map((note) => ({
      noteId: note.noteId,
      mod: note.mod,
      word: fieldText(note, FIELDS.wordPointed) || fieldText(note, FIELDS.word),
      spelling: toComparisonKey(fieldText(note, FIELDS.word)),
      meanings: meaningsOf(note),
      meaningsHtml: fieldHtml(note, FIELDS.meanings),
    }));
}
