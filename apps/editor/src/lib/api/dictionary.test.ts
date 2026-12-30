import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { fetchHomographs, fetchReadings } from './dictionary.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

describe('fetchReadings', () => {
  test('answers with each way the index reads the spelling', async () => {
    vi.stubGlobal('fetch', async (_path: string, init: RequestInit) =>
      Response.json(await localIndex(index)(JSON.parse(String(init.body)))),
    );
    expect(await fetchReadings('ספר')).toEqual(['סֵפֶר', 'סַפָּר', 'סָפַר', 'סְפָר']);
  });

  describe('without the dictionary', () => {
    test('answers with none', async () => {
      vi.stubGlobal('fetch', async () => Response.json({ details: 'No index' }, { status: 503 }));
      expect(await fetchReadings('ספר')).toEqual([]);
    });
  });

  describe('when the lookup fails', () => {
    test('rejects, so a lone download is not taken for the only reading', async () => {
      vi.stubGlobal('fetch', async () => Response.json({ details: 'Oops' }, { status: 500 }));
      await expect(fetchReadings('ספר')).rejects.toThrow('Oops');
    });
  });
});

describe('fetchHomographs', () => {
  const sefer = {
    word: 'ספר',
    pointed: 'סֵפֶר',
    partOfSpeech: 'noun',
    meanings: ['book'],
  } as const;

  test('answers with the other words the index has for the spelling', async () => {
    vi.stubGlobal('fetch', async (_path: string, init: RequestInit) =>
      Response.json(await localIndex(index)(JSON.parse(String(init.body)))),
    );
    expect((await fetchHomographs(sefer)).homographs.map(({ pointed }) => pointed)).toEqual([
      'סַפָּר',
      'סָפַר',
      'סְפָר',
    ]);
  });

  describe('without the dictionary', () => {
    test('answers with none', async () => {
      vi.stubGlobal('fetch', async () => Response.json({ details: 'No index' }, { status: 503 }));
      expect(await fetchHomographs(sefer)).toEqual({ ownPartsOfSpeech: [], homographs: [] });
    });
  });
});
