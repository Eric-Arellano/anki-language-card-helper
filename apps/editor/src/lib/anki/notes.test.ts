import { fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { noteInfo, realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { MISSING_NOTE_MESSAGE, openNote, readNote } from './notes.ts';

const kelev = noteInfo('כלב');

describe('readNote', () => {
  test('answers with the note, its fields keyed by Anki name', async () => {
    const { anki, calls } = fakeAnki({
      findNotes: () => [kelev.noteId],
      notesInfo: () => [kelev],
    });
    expect(await readNote(anki, kelev.noteId)).toEqual({
      noteId: 1751686072898,
      mod: 1793575634,
      fields: realNote('כלב'),
    });
    expect(calls).toEqual([
      { action: 'findNotes', params: { query: '"note:Hebrew" nid:1751686072898' } },
      { action: 'notesInfo', params: { notes: [1751686072898] } },
    ]);
  });

  describe('when no note of the type has the id', () => {
    test('answers with nothing, without asking for its fields', async () => {
      const { anki, calls } = fakeAnki({ findNotes: () => [] });
      expect(await readNote(anki, kelev.noteId)).toBeUndefined();
      expect(calls.map(({ action }) => action)).toEqual(['findNotes']);
    });
  });
});

describe('openNote', () => {
  describe('when Anki no longer has the note', () => {
    test('says so', async () => {
      const { anki } = fakeAnki({ findNotes: () => [] });
      await expect(openNote(anki, kelev.noteId)).rejects.toThrow(MISSING_NOTE_MESSAGE);
    });
  });
});
