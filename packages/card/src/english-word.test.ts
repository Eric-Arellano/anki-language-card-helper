import { lookUpEnglish } from '@anki-hebrew/dictionary/english.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type EnglishMatch, englishMatches, englishSpellings } from './english-word.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

describe('englishSpellings', () => {
  test.each<[string, string[]]>([
    ['know', ['know', 'to know']],
    ['to know', ['to know']],
    [' The Shoes', ['shoes', 'to shoes', 'shoe']],
    ['teeth', ['teeth', 'to teeth', 'tooth']],
    ['police officers', ['police officers', 'to police officers', 'police officer']],
    ['Mom', ['mom', 'mother', 'to mom']],
    ['be', ['be', 'to exist', 'to be']],
    ['have', ['have', 'something has', 'to have']],
    [' ', []],
  ])('of “%s” are %j', (typed, spellings) => {
    expect(englishSpellings(typed)).toEqual(spellings);
  });
});

function shown({ candidate, definition }: EnglishMatch): [string | undefined, string] {
  return [candidate.pointed, definition];
}

/** The pointed spelling and the definition of each match for what a learner typed. */
async function matchesFor(typed: string) {
  const spellings = englishSpellings(typed);
  const candidates = await lookUpEnglish(spellings, localIndex(index));
  const { exact, others } = englishMatches(spellings, candidates);
  return { exact: exact.map(shown), others: others.map(shown) };
}

describe('englishMatches', () => {
  test('gives the definition that matched, not the first', async () => {
    expect(await matchesFor('nurse')).toEqual({
      exact: [['אָחוֹת', '(by extension) nurse']],
      others: [],
    });
  });

  test('puts the word with the meaning nearest the top of its entry first', async () => {
    const { exact } = await matchesFor('dog');
    expect(exact.map(([pointed]) => pointed)).toEqual(['כֶּלֶב', 'כַּלְבָּה']);
  });

  test.each(['know', 'to know', 'To know'])('finds the verb for “%s”', async (typed) => {
    expect(await matchesFor(typed)).toEqual({
      exact: [['יָדַע', 'To know (a fact).']],
      others: [],
    });
  });

  test.each([
    ['shoes', 'נַעַל'],
    ['teeth', 'שֵׁן'],
    ['mom', 'אִמָּא'],
    ['have', 'יֵשׁ'],
    ['there are', 'יֵשׁ'],
  ])('finds a word for “%s” by the English Wiktionary uses', async (typed, pointed) => {
    const { exact } = await matchesFor(typed);
    expect(exact.map(([found]) => found)).toEqual([pointed]);
  });

  describe('for a word that only a longer sense mentions', () => {
    test('puts it among the others', async () => {
      expect(await matchesFor('doctor')).toEqual({
        exact: [['דּוֹקְטוֹר', '(colloquial) doctor']],
        others: [['רוֹפֵא', 'medical doctor, physician']],
      });
    });
  });

  test('leaves out a root', async () => {
    expect(await matchesFor('food')).toEqual({
      exact: [['אֹֽכֶל', '(uncountable) food']],
      others: [],
    });
  });

  describe('for a rare sense or a name', () => {
    test('puts it among the others', async () => {
      expect(await matchesFor('garden')).toEqual({
        exact: [['גִּנָּה', 'garden']],
        others: [['גַּן', '(dated or formal) A garden.']],
      });
      expect(await matchesFor('France')).toEqual({
        exact: [],
        others: [
          [
            'צָרְפַת',
            '(Medieval, Modern Israeli) France (a country located primarily in Western Europe)',
          ],
        ],
      });
    });
  });
});
