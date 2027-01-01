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
  async function englishOf(words: string[], infinitives: string[] = []) {
    const candidates = await findCandidates({ words, infinitives }, localIndex(index));
    return candidates.map(({ english }) => english);
  }

  test('gives the English that two words share, with only the definitions that give it', async () => {
    const candidates = await findCandidates(
      { words: ['הלך', 'טייל'], infinitives: [] },
      localIndex(index),
    );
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
    expect(await englishOf(['ללכת', 'טייל'])).toEqual(['to walk']);
    expect(await englishOf(['טייל'], ['ללכת'])).toEqual(['to walk']);
  });

  test('takes a rarer spelling only as an infinitive', async () => {
    expect(await englishOf(['טייל'], ['הלך'])).toEqual([]);
  });

  test('needs only one common word for a well-known split', async () => {
    expect(await englishOf(['לשאול'])).toEqual(['to ask']);
  });

  test('needs both words to be common', async () => {
    expect(await englishOf(['הלך'])).toEqual([]);
  });
});

test('dictionaryWord finds nothing for a word the dictionary lacks', async () => {
  expect(await dictionaryWord('גלשן', localIndex(index))).toBeUndefined();
});
