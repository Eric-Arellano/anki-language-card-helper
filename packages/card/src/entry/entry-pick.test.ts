import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { describe, expect, test } from 'vitest';
import { type CardInputsDraft, emptyInputsDraft } from '../inputs.ts';
import { inputsForAnotherWord, pickEntry } from './entry-pick.ts';
import { prefillBlanks, prefillDraft } from './prefill.ts';

const kelev = realEntry('כלב', 'noun');
const shulchan = realEntry('שולחן', 'noun');
const amar = realEntry('אמר', 'verb');
const tiyel = realEntry('טייל', 'verb');

const typed: CardInputsDraft = {
  ...emptyInputsDraft(),
  word: 'כלבים',
  meanings: [{ english: 'dog' }],
};

describe('pickEntry', () => {
  test('fills a new card from the entry, and holds what undoes it', () => {
    const { draft, choices } = prefillDraft(typed, kelev);
    expect(pickEntry(typed, kelev, { onlyBlanks: false })).toEqual({
      inputs: draft,
      picked: {
        entry: kelev,
        onlyBlanks: false,
        choices,
        declinedForms: [],
        before: typed,
        filledWord: 'כלב',
      },
    });
  });

  test('fills only the blanks of a note being edited, whose word stays', () => {
    const { draft, choices } = prefillBlanks(typed, kelev);
    expect(pickEntry(typed, kelev, { onlyBlanks: true })).toEqual({
      inputs: draft,
      picked: {
        entry: kelev,
        onlyBlanks: true,
        choices,
        declinedForms: [],
        before: typed,
        filledWord: 'כלבים',
      },
    });
  });

  describe('for a word typed in English', () => {
    const inEnglish: CardInputsDraft = { ...typed, word: 'dog' };

    test.each([
      ['a new card', false],
      ['a note being edited', true],
    ])('gives %s the Hebrew word, and holds the English for undoing', (_, onlyBlanks) => {
      const { inputs, picked } = pickEntry(inEnglish, kelev, { onlyBlanks });
      expect(inputs.word).toBe('כלב');
      expect(picked.choices.word).toBeUndefined();
      expect(picked.before).toEqual(inEnglish);
    });

    test('leaves the word blank for a verb with several infinitives', () => {
      const { inputs } = pickEntry(inEnglish, amar, { onlyBlanks: false });
      expect(inputs.word).toBe('');
    });
  });
});

describe('inputsForAnotherWord', () => {
  test.each([
    ['another word', 'חתול'],
    ['only the start of the word', 'כל'],
    ['nothing', ''],
  ])('restores the inputs from before the pick, with the word typed, for %s', (_, word) => {
    const { picked } = pickEntry(typed, kelev, { onlyBlanks: false });
    expect(inputsForAnotherWord(picked, word)).toEqual({ ...typed, word });
  });

  test('restores them for English typed into a word the entry left blank', () => {
    const { picked } = pickEntry(typed, tiyel, { onlyBlanks: false });
    expect(inputsForAnotherWord(picked, 'dog')).toEqual({ ...typed, word: 'dog' });
  });

  test.each([
    ['another spelling of the word filled', shulchan, 'שלחן'],
    ['a word the entry left blank', tiyel, 'ל'],
  ])('keeps the entry for %s', (_, entry, word) => {
    const { picked } = pickEntry(typed, entry, { onlyBlanks: false });
    expect(inputsForAnotherWord(picked, word)).toBeUndefined();
  });
});
