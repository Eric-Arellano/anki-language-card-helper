import type { AnkiReadClient, NoteInfo } from '@anki-hebrew/anki/client.ts';
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import { type Field, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import { searchByNoteIds, searchByNoteType } from '@anki-hebrew/anki/search.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { LearnerFacingError } from '#lib/problem.ts';

/** A field of `note` as Anki stores it, blank when the note lacks it. */
export function fieldHtml(note: NoteInfo, field: Field): string {
  return note.fields[field.name]?.value ?? '';
}

/** A field of `note` as plain text, blank when the note lacks it. */
export function fieldText(note: NoteInfo, field: Field): string {
  return ankiFieldHtmlToText(fieldHtml(note, field));
}

export const MISSING_NOTE_MESSAGE =
  "Anki no longer has this word. If you deleted the word by mistake, undo that in Anki's Edit menu.";

/** The note of our note type with `noteId`, or `undefined` when Anki has none. */
export async function readNote(
  anki: AnkiReadClient,
  noteId: number,
): Promise<LoadedNote | undefined> {
  // `notesInfo` answers `[{}]` for a missing note, which its schema refuses as a reply Anki
  // shouldn't send. Finding the note first tells a missing note from a broken reply, and keeps
  // out a note of another type, whose fields the editor can't read.
  const query = `${searchByNoteType(NOTE_TYPE)} ${searchByNoteIds([noteId])}`;
  if (!(await anki('findNotes', { query })).includes(noteId)) return undefined;

  const [note] = await anki('notesInfo', { notes: [noteId] });
  if (note === undefined) return undefined;
  return {
    noteId: note.noteId,
    mod: note.mod,
    fields: Object.fromEntries(
      Object.entries(note.fields).map(([name, { value }]) => [name, value]),
    ),
  };
}

/** The note `readNote` finds, for the editor to open, or an error saying Anki has none. */
export async function openNote(anki: AnkiReadClient, noteId: number): Promise<LoadedNote> {
  const note = await readNote(anki, noteId);
  if (note === undefined) throw new LearnerFacingError(MISSING_NOTE_MESSAGE);
  return note;
}
