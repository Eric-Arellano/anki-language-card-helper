import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { expect, test } from 'vitest';
import { onlyEntryFor } from './own-entry.ts';

const kelev = realEntry('כלב', 'noun');
const amar = realEntry('אמר', 'verb');

function found(...candidates: DictionaryCandidate[]): DictionaryLookup {
  return { match: 'exact', candidates, titleHasEntry: true };
}

test('finds the entry with the word’s niqqud and part of speech', () => {
  const word = { wordPointed: ' כֶּלֶב ', partOfSpeech: 'noun' } as const;
  expect(onlyEntryFor(found(amar, kelev), word)).toBe(kelev);
});

test('finds a verb by its infinitive, since its entry is titled with the past', () => {
  const [infinitive] = amar.verb.infinitives;
  const word = { wordPointed: infinitive?.pointed ?? '', partOfSpeech: 'verb' } as const;
  expect(onlyEntryFor(found(kelev, amar), word)).toBe(amar);
});

test.each([
  ['other niqqud', { wordPointed: 'כַּלָּב', partOfSpeech: 'noun' }],
  ['no niqqud', { wordPointed: '', partOfSpeech: 'noun' }],
  ['another part of speech', { wordPointed: 'כֶּלֶב', partOfSpeech: 'adjective' }],
] as const)('finds none for a word with %s', (_, word) => {
  expect(onlyEntryFor(found(kelev), word)).toBeUndefined();
});

test('finds none where two entries fit, since only the learner knows which they mean', () => {
  const word = { wordPointed: 'כֶּלֶב', partOfSpeech: 'noun' } as const;
  expect(onlyEntryFor(found(kelev, { ...kelev, id: -1 }), word)).toBeUndefined();
});
