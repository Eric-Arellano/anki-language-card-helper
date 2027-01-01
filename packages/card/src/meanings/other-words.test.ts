import { describe, expect, test } from 'vitest';
import { type DeckWord, otherWordsFor, otherWordsToName, sameEnglishAs } from './other-words.ts';

const mechonit: DeckWord = { word: 'מְכוֹנִית', meanings: ['car (formal register)'] };
const oto: DeckWord = { word: 'אוֹטוֹ', meanings: ['car (informal register)'] };
const sira: DeckWord = { word: 'סִירָה', meanings: ['boat (small)'] };
const oniya: DeckWord = { word: 'אֳנִיָּה', meanings: ['boat (large)'] };
const lalechet: DeckWord = { word: 'לָלֶכֶת', meanings: ['to walk, go', 'to leave (a place)'] };

describe('otherWordsFor', () => {
  test('names every word that nothing in the English tells apart', () => {
    expect(otherWordsFor('car', [mechonit, oto, lalechet])).toEqual({
      named: ['מְכוֹנִית', 'אוֹטוֹ'],
      sharedSenses: ['car'],
      namesEachOther: true,
      toldApart: [],
    });
  });

  test('names once a word that the deck has twice', () => {
    expect(otherWordsFor('car', [oto, { ...oto }]).named).toEqual(['אוֹטוֹ']);
  });

  // Wiktionary's, for לקח and אוטו.
  test('leaves out a word that means it only in old or rare Hebrew', () => {
    const lakachat: DeckWord = {
      word: 'לָקַחַת',
      meanings: ['to take', '(archaic) to take as a wife'],
    };
    expect(otherWordsFor('to take as a wife', [lakachat])).toEqual({
      named: [],
      sharedSenses: [],
      namesEachOther: true,
      toldApart: [],
    });
    expect(otherWordsFor('to take', [lakachat]).named).toEqual(['לָקַחַת']);
  });

  test('names a word that means it in casual Hebrew', () => {
    const casual: DeckWord = { word: 'אוֹטוֹ', meanings: ['(colloquial) car'] };
    expect(otherWordsFor('car', [casual]).named).toEqual(['אוֹטוֹ']);
  });

  test('says when a word it names won’t name it back', () => {
    expect(otherWordsFor('boat', [sira])).toMatchObject({
      named: ['סִירָה'],
      namesEachOther: false,
    });
  });

  describe('when the English has brackets', () => {
    test('names only a word whose brackets are the same', () => {
      expect(otherWordsFor('boat (small)', [sira, oniya])).toEqual({
        named: ['סִירָה'],
        sharedSenses: ['boat'],
        namesEachOther: true,
        toldApart: [oniya],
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

describe('sameEnglishAs', () => {
  test('gathers the words that the meanings name, and the English they share', () => {
    expect(sameEnglishAs(['car', 'to go', 'to walk'], [mechonit, oto, lalechet])).toEqual({
      words: ['מְכוֹנִית', 'אוֹטוֹ', 'לָלֶכֶת'],
      senses: ['car', 'to go', 'to walk'],
    });
  });

  test('is nothing where brackets tell the words apart', () => {
    expect(sameEnglishAs(['boat (large)'], [sira])).toBeUndefined();
  });
});
