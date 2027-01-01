import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { dictionaryWord, findCandidates } from './candidates.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;
beforeAll(async () => {
  index = await buildFixtureIndex();
});
afterAll(() => index.remove());

describe('findCandidates', () => {
  test('gives the English that two words share, with only the definitions that give it', async () => {
    const candidates = await findCandidates(['הלך', 'טייל'], localIndex(index));
    expect(candidates).toEqual([
      {
        english: 'to walk',
        words: [
          {
            word: 'ללכת',
            entries: [
              {
                pointed: 'הָלַךְ',
                partOfSpeech: 'verb',
                definitions: ['to walk, go, especially on foot'],
              },
            ],
          },
          {
            word: 'טייל',
            entries: [
              {
                pointed: 'טִיֵּל',
                partOfSpeech: 'verb',
                definitions: ['to hike, to walk (for pleasure), to journey'],
              },
            ],
          },
        ],
      },
    ]);
  });

  test('takes a verb that is common only as its infinitive', async () => {
    const candidates = await findCandidates(['ללכת', 'טייל'], localIndex(index));
    expect(candidates.map(({ english }) => english)).toEqual(['to walk']);
  });

  test('needs both words to be common', async () => {
    expect(await findCandidates(['הלך'], localIndex(index))).toEqual([]);
  });
});

test('dictionaryWord finds nothing for a word the dictionary lacks', async () => {
  expect(await dictionaryWord('גלשן', localIndex(index))).toBeUndefined();
});
