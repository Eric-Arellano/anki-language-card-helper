import { describe, expect, test } from 'vitest';
import { type CardInputsDraft, emptyInputsDraft } from '../inputs.ts';
import { examplesWithoutWord } from './examples.ts';

const rakevet: CardInputsDraft = {
  ...emptyInputsDraft(),
  word: 'רכבת',
  wordPointed: 'רַכֶּבֶת',
  partOfSpeech: 'noun',
};

describe('examplesWithoutWord', () => {
  test('gives the rows whose Hebrew uses no form of the word', () => {
    expect(
      examplesWithoutWord({
        examples: [
          { hebrew: 'כרטיס רכבת.', english: 'A train ticket.' },
          { hebrew: ' ', english: 'The bus is late.' },
          { hebrew: 'האוטובוס מאחר.', english: 'The bus is late.' },
        ],
        inputs: rakevet,
        formsField: '',
      }),
    ).toEqual([2]);
  });

  describe('before there is a Hebrew word to look for', () => {
    test.each([
      ['the word is blank', ' '],
      ['the word is still the English typed to look it up', 'train'],
    ])('gives none while %s', (_, word) => {
      expect(
        examplesWithoutWord({
          examples: [{ hebrew: 'האוטובוס מאחר', english: 'the bus is late' }],
          inputs: { ...rakevet, word },
          formsField: '',
        }),
      ).toEqual([]);
    });
  });

  // `לפנינו`, since `לפניי` would match the word itself, whose ו and י don't count.
  test('accepts a form typed into Forms', () => {
    expect(
      examplesWithoutWord({
        examples: [{ hebrew: 'הוא עמד לפנינו', english: 'he stood before us' }],
        inputs: {
          ...emptyInputsDraft(),
          word: 'לפני',
          wordPointed: 'לִפְנֵי',
          partOfSpeech: 'preposition',
        },
        formsField: 'me: לְפָנַי\nus: לְפָנֵינוּ',
      }),
    ).toEqual([]);
  });
});
