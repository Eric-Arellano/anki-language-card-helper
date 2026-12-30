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

  test('lists once a reading that two entries point differently', async () => {
    const lookup = await lookupOf('כלב');
    const withMeteg = lookup.candidates.map((candidate) => ({
      ...candidate,
      pointed: candidate.pointed?.replace('כֶּ', 'כֶּ\u05BD'),
    }));
    expect(
      spellingReadings({ ...lookup, candidates: [...lookup.candidates, ...withMeteg] }, 'כלב'),
    ).toEqual(['כֶּלֶב']);
  });

  test('reads the spelling as the lookup does', async () => {
    expect(spellingReadings(await lookupOf(' כֶּלֶב'), ' כֶּלֶב')).toEqual(['כֶּלֶב']);
  });

  describe('for a verb’s present', () => {
    test('lists it', async () => {
      expect(spellingReadings(await lookupOf('אוכל'), 'אוכל')).toEqual(['אֹֽכֶל', 'אֻכַּל', 'אוֹכֵל']);
    });

    test.each([
      ['a ו', 'מדבר', 'מְדֻבָּר', ['מְדַבֵּר']],
      ['a second י', 'מטיל', 'מְטַיֵּל', []],
    ])(
      'leaves out one that ktiv male spells with %s more',
      async (_, spelling, present, readings) => {
        const lookup = await lookupOf(spelling);
        expect(
          lookup.candidates.flatMap((candidate) =>
            candidate.partOfSpeech === 'verb' ? candidate.verb.presents : [],
          ),
        ).toContain(present);
        expect(spellingReadings(lookup, spelling)).toEqual(readings);
      },
    );
  });

  describe('for a verb’s past for “she”', () => {
    test.each([
      ['שאלה', ['שְׁאֵלָה', 'שָׁאֲלָה']],
      ['ילדה', ['יַלְדָּה', 'יָלְדָה']],
      // The title, בוש, has a ו that the past for “he”, בֹּשׁ, lacks and this one keeps.
      ['בושה', ['בּוּשָׁה', 'בּוֹשָׁה']],
    ])('lists it for %s', async (spelling, readings) => {
      expect(spellingReadings(await lookupOf(spelling), spelling)).toEqual(readings);
    });

    test('lists it once with a noun read alike', async () => {
      expect(spellingReadings(await lookupOf('צרה'), 'צרה')).toEqual(['צָרָה']);
    });

    test('leaves out one that ktiv male spells with the title’s י', async () => {
      const lookup = await lookupOf('בהלה');
      expect(
        lookup.candidates.flatMap((candidate) =>
          candidate.partOfSpeech === 'verb' ? candidate.verb.femininePasts : [],
        ),
      ).toEqual(['בִּהֲלָה']);
      expect(spellingReadings(lookup, 'בהלה')).toEqual(['בֶּהָלָה']);
    });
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
