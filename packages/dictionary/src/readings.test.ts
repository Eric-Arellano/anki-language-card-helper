import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { lookUp } from './lookup.ts';
import { spellingReadings } from './readings.ts';
import { buildFixtureIndex } from './testing/dictionary-index.ts';
import { localIndex } from './testing/local-index.ts';
import type { DictionaryLookup } from './types.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function lookupOf(word: string): Promise<DictionaryLookup> {
  return lookUp(word, localIndex(index));
}

describe('spellingReadings', () => {
  test('lists each reading of the spelling', async () => {
    expect(spellingReadings(await lookupOf('ספר'), 'ספר')).toEqual(['סֵפֶר', 'סַפָּר', 'סָפַר', 'סְפָר']);
  });

  test('lists entries read alike once', async () => {
    expect(
      (await lookupOf('פרה')).candidates.filter(({ pointed }) => pointed === 'פָּרָה'),
    ).toHaveLength(2);
    expect(spellingReadings(await lookupOf('פרה'), 'פרה')).toEqual(['פָּרָה', 'פֶּרֶה']);
  });

  test('lists one reading for a spelling with one', async () => {
    expect(spellingReadings(await lookupOf('כלב'), 'כלב')).toEqual(['כֶּלֶב']);
  });

  describe('for a spelling that only leaves out a title’s ו', () => {
    test('finds none, though the lookup finds the entry', async () => {
      const lookup = await lookupOf('חם');
      expect(lookup.match).toBe('exact');
      expect(lookup.candidates.map(({ title }) => title)).toEqual(['חום']);
      expect(spellingReadings(lookup, 'חם')).toEqual([]);
    });
  });

  describe('when the match is only possible', () => {
    test('finds none', async () => {
      expect(spellingReadings({ ...(await lookupOf('ספר')), match: 'possible' }, 'ספר')).toEqual(
        [],
      );
    });
  });
});
