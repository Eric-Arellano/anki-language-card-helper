import type { NoteInfo } from '@anki-hebrew/anki/client.ts';
import { FIELD_NAMES, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import type { FakeActionHandlers } from '@anki-hebrew/anki/testing/fake-anki.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';

/** What a search finds, or the error it fails with. */
export type Found = readonly NoteInfo[] | Error;

/** The notes Anki holds, and those its search for the word, the root or the English finds. */
type NotesInAnki = {
  held: readonly LoadedNote[];
  foundByWord: Found;
  foundByRoot: Found;
  foundByMeaning: Found;
};

// As Anki's `notesInfo` answers for a note the editor loaded.
function asNoteInfo({ noteId, mod, fields }: LoadedNote): NoteInfo {
  return {
    noteId,
    mod,
    modelName: NOTE_TYPE,
    fields: Object.fromEntries(
      Object.entries(fields).map(([name, value]) => [
        name,
        { value, order: FIELD_NAMES.indexOf(name) },
      ]),
    ),
  };
}

function notesFound(found: Found): readonly NoteInfo[] {
  if (found instanceof Error) throw found;
  return found;
}

function noteIds(notes: readonly { noteId: number }[]): number[] {
  return notes.map(({ noteId }) => noteId);
}

// An Anki whose searches find what the test says, by the field each searches. A search by id finds
// only the notes Anki holds, so a note can be found by its word and gone by the time it opens.
function ankiHolding({
  held,
  foundByWord,
  foundByRoot,
  foundByMeaning,
}: NotesInAnki): FakeActionHandlers {
  return {
    findNotes: ({ query }) => {
      const byId = query.match(/\bnid:(\d+)/);
      if (byId !== null) return noteIds(held).filter((noteId) => noteId === Number(byId[1]));
      if (query.includes('"Word:')) return noteIds(notesFound(foundByWord));
      if (query.includes('"Root:')) return noteIds(notesFound(foundByRoot));
      if (query.includes('"Meanings:')) return noteIds(notesFound(foundByMeaning));
      throw new Error(`the stub's Anki can't search ${query}`);
    },
    notesInfo: ({ notes: requestedIds }) => {
      const found = [foundByWord, foundByRoot, foundByMeaning].flatMap((each) =>
        each instanceof Error ? [] : each,
      );
      const all = [...held.map(asNoteInfo), ...found];
      return requestedIds.flatMap((noteId) => all.find((note) => note.noteId === noteId) ?? []);
    },
    // Each file's bytes are its name, so a test can tell which file an element shows.
    retrieveMediaFile: ({ filename }) => Buffer.from(filename).toString('base64'),
  };
}

/** Answers a read as `/api/anki/read` does, in Anki's own envelope. */
export function answerRead(
  notes: NotesInAnki,
  { action, params }: { action: keyof FakeActionHandlers; params: unknown },
) {
  const handler = ankiHolding(notes)[action] as ((params: unknown) => unknown) | undefined;
  if (handler === undefined) throw new Error(`the stub's Anki has no ${action}`);
  return { result: handler(params), error: null };
}
