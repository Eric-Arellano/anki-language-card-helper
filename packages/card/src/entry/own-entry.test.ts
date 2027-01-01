import { realEntries, realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import { onlyEntryFor } from './own-entry.ts';

const kelev = realEntry('כלב', 'noun');
const amar = realEntry('אמר', 'verb');

function found(...candidates: DictionaryCandidate[]): DictionaryLookup {
  return { match: 'exact', candidates, titleHasEntry: true };
}

test('finds the entry with the word’s niqqud and part of speech', () => {
  const word = { wordPointed: ' כֶּלֶב ', partOfSpeech: 'noun', meanings: ['hound'] } as const;
  expect(onlyEntryFor(found(amar, kelev), word)).toBe(kelev);
});

test('finds a verb by its infinitive, since its entry is titled with the past', () => {
  const [infinitive] = amar.verb.infinitives;
  const word = {
    wordPointed: infinitive?.pointed ?? '',
    partOfSpeech: 'verb',
    meanings: [],
  } as const;
  expect(onlyEntryFor(found(kelev, amar), word)).toBe(amar);
});

test.each([
  ['other niqqud', { wordPointed: 'כַּלָּב', partOfSpeech: 'noun' }],
  ['no niqqud', { wordPointed: '', partOfSpeech: 'noun' }],
  ['another part of speech', { wordPointed: 'כֶּלֶב', partOfSpeech: 'adjective' }],
] as const)('finds none for a word with %s', (_, word) => {
  expect(onlyEntryFor(found(kelev), { ...word, meanings: ['dog'] })).toBeUndefined();
});

describe('where two entries have its niqqud and part of speech', () => {
  const [trouble, coWife] = realEntries('צרה', 'noun');

  test.each([
    ['the one with a meaning of the card’s', ['hardship', 'trouble'], trouble],
    ['the other by its own meaning', ['co-wife'], coWife],
    ['none when the card’s meanings are in neither', ['hardship'], undefined],
    ['none when the card has meanings of both', ['trouble', 'co-wife'], undefined],
  ])('finds %s', (_, meanings, entry) => {
    const word = { wordPointed: 'צָרָה', partOfSpeech: 'noun', meanings } as const;
    expect(onlyEntryFor(found(...realEntries('צרה', 'noun')), word)).toBe(entry);
  });
});
