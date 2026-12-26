import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import type { DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { homographsOf } from './homographs.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function lookupOf(word: string): Promise<DictionaryLookup> {
  return lookUp(word, localIndex(index));
}

describe('homographsOf', () => {
  test('lists the entries with the same spelling and other niqqud', async () => {
    expect(homographsOf(await lookupOf('ספר'), 'ספר', 'סֵפֶר', 'noun')).toEqual([
      { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
      { pointed: 'סָפַר', partOfSpeech: 'verb', definitions: ['to count'] },
      { pointed: 'סְפָר', partOfSpeech: 'noun', definitions: ['border, frontier'] },
    ]);
  });

  test('compares the niqqud after NFC', async () => {
    // סַפָּר with its dagesh before its qamats, the order NFC reverses.
    const barber = 'ס\u05B7פ\u05BC\u05B8ר';
    expect(
      homographsOf(await lookupOf('ספר'), 'ספר', barber, 'noun').map(({ pointed }) => pointed),
    ).toEqual(['סֵפֶר', 'סָפַר', 'סְפָר']);
  });

  describe('when the note points its word another way than the dictionary', () => {
    test.each([
      ['with a meteg', 'ספר', 'סֵ\u05BDפֶר', 'noun', ['סַפָּר', 'סָפַר', 'סְפָר']],
      ['without its vowel letter', 'גדול', 'גָּדֹל', 'adjective', []],
    ] as const)(
      'leaves out its own entry, pointed %s',
      async (_, word, pointed, partOfSpeech, others) => {
        expect(
          homographsOf(await lookupOf(word), word, pointed, partOfSpeech).map(
            (other) => other.pointed,
          ),
        ).toEqual(others);
      },
    );
  });

  describe('when another entry is pointed like the note’s own', () => {
    test('tells them apart by part of speech', async () => {
      expect(homographsOf(await lookupOf('פרה'), 'פרה', 'פָּרָה', 'noun')).toEqual([
        {
          pointed: 'פָּרָה',
          partOfSpeech: 'verb',
          definitions: [
            '(poetic, biblical) to bear fruit, be fruitful',
            '(figuratively, biblical) to procreate, multiply, increase',
          ],
        },
        expect.objectContaining({ pointed: 'פֶּרֶה' }),
      ]);
    });

    test('leaves out every such entry when none has the note’s part of speech', async () => {
      expect(
        homographsOf(await lookupOf('פרה'), 'פרה', 'פָּרָה', 'other').map(({ pointed }) => pointed),
      ).toEqual(['פֶּרֶה']);
    });
  });

  describe('when the note’s own word has another part of speech pointed alike', () => {
    test('leaves it out', async () => {
      expect((await lookupOf('תדיר')).candidates.map(({ partOfSpeech }) => partOfSpeech)).toEqual([
        'adverb',
        'adjective',
      ]);
      expect(homographsOf(await lookupOf('תדיר'), 'תדיר', 'תָּדִיר', 'adjective')).toEqual([]);
    });
  });

  describe('when another word of another part of speech is pointed alike', () => {
    test.each([
      ['שנה', 'שָׁנָה', 'noun', 'verb'],
      ['אב', 'אָב', 'noun', 'other'],
    ] as const)('lists it, for %s', async (word, pointed, partOfSpeech, other) => {
      expect(
        homographsOf(await lookupOf(word), word, pointed, partOfSpeech).filter(
          (homograph) => homograph.pointed === pointed,
        ),
      ).toEqual([expect.objectContaining({ partOfSpeech: other })]);
    });
  });

  describe('when another entry has an alternative spelling like the note’s word', () => {
    test('lists it by that spelling', async () => {
      expect(homographsOf(await lookupOf('פרה'), 'פרה', 'פָּרָה', 'noun')).toContainEqual({
        pointed: 'פֶּרֶה',
        partOfSpeech: 'noun',
        definitions: [
          'wild ass (primarily Equus hemionus)',
          '(Biblical, figuratively) someone living in the wild as an animal does',
          '(as a modifier) wild, untamed',
        ],
      });
    });

    test('leaves it out when the spelling only leaves out a ו or י', async () => {
      expect((await lookupOf('חם')).candidates.map(({ pointed }) => pointed)).toEqual(['חֹם']);
      expect(homographsOf(await lookupOf('חם'), 'חם', 'חַם', 'adjective')).toEqual([]);
    });

    test('leaves it out when the note is pointed that way', async () => {
      expect(
        homographsOf(await lookupOf('פרה'), 'פרה', 'פֶּרֶה', 'noun').map(({ pointed }) => pointed),
      ).toEqual(['פָּרָה', 'פָּרָה']);
    });
  });

  describe('when the lookup reached an entry through its forms', () => {
    test('leaves it out', async () => {
      expect((await lookupOf('כלב')).candidates.map(({ pointed }) => pointed)).toContain('כַּלְבָּה');
      expect(homographsOf(await lookupOf('כלב'), 'כלב', 'כֶּלֶב', 'noun')).toEqual([]);
    });

    test('leaves out a verb’s own entry, found by its infinitive', async () => {
      expect(homographsOf(await lookupOf('לדבר'), 'לדבר', 'לְדַבֵּר', 'verb')).toEqual([]);
    });
  });

  describe('for a verb’s infinitive', () => {
    test('lists the other verb whose infinitive has its spelling, by that infinitive', async () => {
      expect(homographsOf(await lookupOf('לפנות'), 'לפנות', 'לִפְנוֹת', 'verb')).toEqual([
        {
          pointed: 'לְפַנּוֹת',
          partOfSpeech: 'verb',
          definitions: ['(transitive) to clear (an area or space of someone or something)'],
        },
      ]);
      expect(
        homographsOf(await lookupOf('לפנות'), 'לפנות', 'לְפַנּוֹת', 'verb').map(
          ({ pointed }) => pointed,
        ),
      ).toEqual(['לִפְנוֹת']);
    });

    test('leaves out a verb whose infinitive is spelled otherwise', async () => {
      expect((await lookupOf('לספר')).candidates.map(({ pointed }) => pointed)).toEqual(['סָפַר']);
      expect(homographsOf(await lookupOf('לספר'), 'לספר', 'לְסַפֵּר', 'verb')).toEqual([]);
    });
  });

  describe('without niqqud for the note', () => {
    test('finds none', async () => {
      expect(homographsOf(await lookupOf('ספר'), 'ספר', ' ', 'noun')).toEqual([]);
    });
  });

  describe('when the match is only possible', () => {
    test('finds none', async () => {
      expect(
        homographsOf({ ...(await lookupOf('ספר')), match: 'possible' }, 'ספר', 'סֵפֶר', 'noun'),
      ).toEqual([]);
    });
  });
});
