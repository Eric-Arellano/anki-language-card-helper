import { describe, expect, test } from 'vitest';
import { type DeckWord, otherWordsFor, otherWordsToName } from './other-words.ts';

const mechonit: DeckWord = { word: 'מְכוֹנִית', meanings: ['car (formal register)'] };
const oto: DeckWord = { word: 'אוֹטוֹ', meanings: ['car (informal register)'] };
const lalechet: DeckWord = { word: 'לָלֶכֶת', meanings: ['to walk, go', 'to leave (a place)'] };

describe('otherWordsFor', () => {
  test('names every word that nothing in the English tells apart', () => {
    expect(otherWordsFor('car', [mechonit, oto, lalechet])).toEqual({
      named: ['מְכוֹנִית', 'אוֹטוֹ'],
      sharedSenses: ['car'],
      toldApart: [],
    });
  });

  test('names once a word that the deck has twice', () => {
    expect(otherWordsFor('car', [oto, { ...oto }]).named).toEqual(['אוֹטוֹ']);
  });

  describe('when the English has brackets', () => {
    test('names only a word whose brackets are the same', () => {
      expect(otherWordsFor('car (formal register)', [mechonit, oto])).toEqual({
        named: ['מְכוֹנִית'],
        sharedSenses: ['car'],
        toldApart: [oto],
      });
    });

    test('shares senses only with the words it names', () => {
      const linsoa: DeckWord = { word: 'לִנְסֹעַ', meanings: ['to travel (by car)'] };
      const others = otherWordsFor('to go, travel (by car)', [linsoa, lalechet]);
      expect(others.named).toEqual(['לִנְסֹעַ']);
      expect(others.sharedSenses).toEqual(['to travel']);
    });

    test('gives a word it tells apart only the meanings they share', () => {
      expect(otherWordsFor('to go (by car)', [lalechet]).toldApart).toEqual([
        { word: 'לָלֶכֶת', meanings: ['to walk, go'] },
      ]);
    });
  });
});

describe('otherWordsToName', () => {
  test('gives each meaning its own, leaving out a meaning with none', () => {
    expect(
      otherWordsToName(['to go', 'to travel', 'to leave (a job)', 'car'], [lalechet, oto]),
    ).toEqual(
      new Map([
        ['to go', ['לָלֶכֶת']],
        ['car', ['אוֹטוֹ']],
      ]),
    );
  });
});
