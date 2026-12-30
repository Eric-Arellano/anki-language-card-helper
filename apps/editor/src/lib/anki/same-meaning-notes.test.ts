import { ankiWithNotes } from '@anki-hebrew/anki/testing/fake-anki.ts';
import bayitNotes from '@anki-hebrew/tests/fixtures/anki/notes-info-bayit.json' with {
  type: 'json',
};
import lalechetNotes from '@anki-hebrew/tests/fixtures/anki/notes-info-lalechet.json' with {
  type: 'json',
};
import mechonitOtoNotes from '@anki-hebrew/tests/fixtures/anki/notes-info-mechonit-oto.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { findSameMeaningNotes } from './same-meaning-notes.ts';

describe('findSameMeaningNotes', () => {
  describe('when other words share a meaning', () => {
    test('lists each, pointed, with all its meanings', async () => {
      const { anki, calls } = ankiWithNotes(mechonitOtoNotes);
      expect(await findSameMeaningNotes(anki, ['car', 'automobile'])).toEqual([
        {
          noteId: 1751762491688,
          mod: mechonitOtoNotes[0]?.mod,
          word: 'מְכוֹנִית',
          spelling: 'מכונית',
          meanings: ['car (formal register)'],
          meaningsHtml: 'car (formal register)',
        },
        {
          noteId: 1751762573921,
          mod: mechonitOtoNotes[1]?.mod,
          word: 'אוֹטוֹ',
          spelling: 'אוטו',
          meanings: ['car (informal register)'],
          meaningsHtml: 'car (informal register)',
        },
      ]);
      expect(calls[0]).toEqual({
        action: 'findNotes',
        params: {
          query: String.raw`"note:Hebrew" ("Meanings:re:\bcar\b" OR "Meanings:re:\bautomobile\b")`,
        },
      });
    });

    test('gives a word without niqqud as it is', async () => {
      const [mechonit] = mechonitOtoNotes;
      if (mechonit === undefined) throw new Error('No fixture note');
      const unpointed = {
        ...mechonit,
        fields: { ...mechonit.fields, 'Word pointed': { value: '', order: 1 } },
      };
      const { anki } = ankiWithNotes([unpointed]);
      const [found] = await findSameMeaningNotes(anki, ['car']);
      expect(found?.word).toBe('מכונית');
    });
  });

  describe('for a verb', () => {
    test('searches without its “to”, which a list may not repeat', async () => {
      const { anki, calls } = ankiWithNotes(lalechetNotes);
      const found = await findSameMeaningNotes(anki, ['To travel.', 'To go.', 'go']);
      expect(found.map((note) => note.word)).toEqual(['לָלֶכֶת']);
      expect(calls[0]).toEqual({
        action: 'findNotes',
        params: {
          query: String.raw`"note:Hebrew" ("Meanings:re:\btravel\b" OR "Meanings:re:\bgo\b")`,
        },
      });
    });
  });

  // Each has to name the words that share its own English, not only the one being saved.
  describe('when a word it finds lists another sense beside the one they share', () => {
    test('searches for that sense too', async () => {
      const { anki, calls } = ankiWithNotes(lalechetNotes);
      const found = await findSameMeaningNotes(anki, ['to walk']);
      expect(found.map((note) => note.word)).toEqual(['לָלֶכֶת']);
      expect(
        calls.filter(({ action }) => action === 'findNotes').map(({ params }) => params),
      ).toEqual([
        { query: String.raw`"note:Hebrew" "Meanings:re:\bwalk\b"` },
        { query: String.raw`"note:Hebrew" "Meanings:re:\bgo\b"` },
      ]);
    });
  });

  describe('when the search finds the meaning only in parentheses', () => {
    test('leaves the note out', async () => {
      const { anki } = ankiWithNotes(mechonitOtoNotes);
      expect(await findSameMeaningNotes(anki, ['register'])).toEqual([]);
    });
  });

  describe('when nothing matches', () => {
    test('does not ask for note details', async () => {
      const { anki, calls } = ankiWithNotes([]);
      expect(await findSameMeaningNotes(anki, ['house'])).toEqual([]);
      expect(calls.map((call) => call.action)).toEqual(['findNotes']);
    });
  });

  describe('when the meanings are blank', () => {
    test('asks Anki nothing', async () => {
      const { anki, calls } = ankiWithNotes(bayitNotes);
      expect(await findSameMeaningNotes(anki, [' ', '()'])).toEqual([]);
      expect(calls).toEqual([]);
    });
  });
});
