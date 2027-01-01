import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import { emptyInputsDraft } from '../inputs.ts';
import type { MeaningLine } from '../meanings/line.ts';
import type { NounDraft } from '../parts-of-speech/noun.ts';
import { trickyFormOffers } from './tricky-form-offers.ts';

const table = [{ english: 'table' }];

const shulchan: NounDraft = {
  gender: 'm',
  pluralOnly: false,
  plural: 'שֻׁלְחָנוֹת',
  feminine: '',
  femininePlural: '',
};

// The feminine is hard to guess, and its plural isn't.
const kelev: NounDraft = {
  ...shulchan,
  plural: 'כְּלָבִים',
  feminine: 'כַּלְבָּה',
  femininePlural: 'כְּלָבוֹת',
};

function offersFor(
  noun: NounDraft,
  wordPointed: string,
  meanings: MeaningLine[],
  entry?: DictionaryEntry,
) {
  return trickyFormOffers(
    { ...emptyInputsDraft(), partOfSpeech: 'noun', noun, wordPointed, meanings },
    entry,
  );
}

function offersForAdjective(wordPointed: string, feminine: string, english: string) {
  const empty = emptyInputsDraft();
  return trickyFormOffers(
    {
      ...empty,
      partOfSpeech: 'adjective',
      adjective: { ...empty.adjective, feminine },
      wordPointed,
      meanings: [{ english }],
    },
    undefined,
  );
}

const offeredTable = {
  form: 'שֻׁלְחָנוֹת',
  reason: { kind: 'masculine-with-ot', singular: 'שֻׁלְחָן' },
  answer: 'שֻׁלְחָנוֹת טוֹבִים',
  prompt: 'good tables',
};

describe('trickyFormOffers', () => {
  test('offers an irregular plural, with the answer its gender agrees with', () => {
    expect(offersFor(shulchan, 'שֻׁלְחָן', table)).toEqual([offeredTable]);
  });

  describe('for a regular plural', () => {
    test('offers nothing', () => {
      expect(offersFor({ ...shulchan, plural: 'כְּלָבִים' }, 'כֶּלֶב', table)).toEqual([]);
    });
  });

  describe('for a feminine counterpart with an irregular plural', () => {
    test('offers it as feminine', () => {
      expect(
        offersFor(
          { ...shulchan, feminine: 'אִשָּׁה', femininePlural: 'נָשִׁים', plural: 'אִישִׁים' },
          'אִישׁ',
          [{ english: 'man' }],
        ),
      ).toEqual([
        {
          form: 'נָשִׁים',
          reason: { kind: 'feminine-with-im', singular: 'אִשָּׁה' },
          answer: 'נָשִׁים טוֹבוֹת',
          prompt: '',
        },
      ]);
    });
  });

  describe('for a feminine that sounds different', () => {
    test('offers it, with the first synonym in its own entry', () => {
      expect(offersFor(kelev, 'כֶּלֶב', [{ english: 'dog' }], realEntry('כלב', 'noun'))).toEqual([
        {
          form: 'כַּלְבָּה',
          reason: { kind: 'first-vowel', masculine: 'כֶּלֶב' },
          answer: 'כַּלְבָּה',
          prompt: 'dog (female)',
        },
      ]);
    });

    test('leaves the prompt blank where the feminine has no entry', () => {
      const entry = realEntry('כלב', 'noun');
      const withoutDefinition = { ...entry, noun: { ...entry.noun, feminineDefinitions: [] } };
      const offers = offersFor(kelev, 'כֶּלֶב', [{ english: 'dog' }], withoutDefinition);
      expect(offers.map(({ form, prompt }) => [form, prompt])).toEqual([['כַּלְבָּה', '']]);
    });

    test('leaves the prompt blank for another feminine than the entry gives', () => {
      // A learner who picked כלב and then typed another word's feminine.
      const offers = offersFor(
        { ...shulchan, plural: 'מְלָכִים', feminine: 'מַלְכָּה' },
        'מֶלֶךְ',
        [{ english: 'king' }],
        realEntry('כלב', 'noun'),
      );
      expect(offers.map(({ form, prompt }) => [form, prompt])).toEqual([['מַלְכָּה', '']]);
    });

    test('offers nothing once the word is feminine', () => {
      expect(offersFor({ ...kelev, gender: 'f', plural: '' }, 'כֶּלֶב', [{ english: 'dog' }])).toEqual(
        [],
      );
    });
  });

  describe('for a feminine and its plural, both hard to guess', () => {
    test('offers the plural first, and takes the English of both from one entry', () => {
      const offers = offersFor(
        // A slip in the plural, since no common word has both.
        { ...kelev, femininePlural: 'כַּלְבִּים' },
        'כֶּלֶב',
        [{ english: 'dog' }],
        realEntry('כלב', 'noun'),
      );
      expect(offers.map(({ form, prompt }) => [form, prompt])).toEqual([
        ['כַּלְבִּים', 'good dogs (female)'],
        ['כַּלְבָּה', 'dog (female)'],
      ]);
    });
  });

  describe('for an adjective whose feminine sounds different', () => {
    test('offers it, with “(feminine)” after the first synonym', () => {
      expect(offersForAdjective('מָתוֹק', 'מְתוּקָה', 'sweet, cute: having a pleasant taste')).toEqual([
        {
          form: 'מְתוּקָה',
          reason: { kind: 'o-to-u', masculine: 'מָתוֹק' },
          answer: 'מְתוּקָה',
          prompt: 'sweet (feminine): having a pleasant taste',
        },
      ]);
    });

    test('leaves the prompt blank while the meanings are', () => {
      expect(offersForAdjective('מָתוֹק', 'מְתוּקָה', '').map(({ prompt }) => prompt)).toEqual(['']);
    });
  });

  describe('for a regular adjective', () => {
    test('offers nothing', () => {
      expect(offersForAdjective('גָּדוֹל', 'גְּדוֹלָה', 'big')).toEqual([]);
    });
  });

  describe('for a noun and its feminine, both irregular', () => {
    test("offers the noun's own plural first", () => {
      expect(
        offersFor(
          { ...shulchan, plural: 'אָבוֹת', feminine: 'אֵם', femininePlural: 'אִמָּהוֹת' },
          'אָב',
          table,
        ).map(({ form }) => form),
      ).toEqual(['אָבוֹת', 'אִמָּהוֹת']);
    });
  });

  describe('for a part of speech changed from noun', () => {
    test('offers nothing', () => {
      expect(
        trickyFormOffers(
          {
            ...emptyInputsDraft(),
            partOfSpeech: 'adjective',
            noun: shulchan,
            wordPointed: 'שֻׁלְחָן',
          },
          undefined,
        ),
      ).toEqual([]);
    });
  });

  describe('for the same plural typed under both genders', () => {
    test('offers it once', () => {
      // A slip, but one that would otherwise make the offer twice.
      expect(
        offersFor({ ...shulchan, feminine: 'כַּלְבָּה', femininePlural: 'שֻׁלְחָנוֹת' }, 'שֻׁלְחָן', table),
      ).toEqual([offeredTable]);
    });
  });

  describe('for a feminine noun', () => {
    test('ignores the counterpart typed under masculine', () => {
      expect(
        offersFor(
          { ...shulchan, gender: 'f', plural: 'דְּלָתוֹת', femininePlural: 'שֻׁלְחָנִים' },
          'דֶּלֶת',
          table,
        ),
      ).toEqual([]);
    });
  });

  describe('for a plural whose letters change', () => {
    test('asks for it alone', () => {
      expect(
        offersFor({ ...shulchan, plural: 'בָּתִּים' }, 'בַּיִת', [{ english: 'house, home' }]),
      ).toEqual([
        {
          form: 'בָּתִּים',
          reason: { kind: 'changed-stem', singular: 'בַּיִת' },
          answer: 'בָּתִּים',
          prompt: 'houses',
        },
      ]);
    });
  });

  describe('for a meaning with a label', () => {
    test('puts “good” after the label', () => {
      expect(
        offersFor({ ...shulchan, plural: 'רְחוֹבוֹת' }, 'רְחוֹב', [
          { english: '(Modern Israeli) street' },
        ]).map(({ prompt }) => prompt),
      ).toEqual(['(Modern Israeli) good streets']);
    });
  });

  describe('while the meanings are blank', () => {
    test('leaves the prompt blank', () => {
      expect(offersFor(shulchan, 'שֻׁלְחָן', [{ english: ' ' }])).toEqual([
        { ...offeredTable, prompt: '' },
      ]);
    });
  });

  describe('for several meanings', () => {
    test('prompts with the first', () => {
      expect(
        offersFor(shulchan, 'שֻׁלְחָן', [{ english: '' }, { english: 'table' }, { english: 'desk' }]),
      ).toEqual([offeredTable]);
    });
  });

  describe('while the gender is unchosen', () => {
    test('offers nothing', () => {
      expect(offersFor({ ...shulchan, gender: undefined }, 'שֻׁלְחָן', table)).toEqual([]);
    });
  });

  describe('for a noun that is only plural', () => {
    test('offers nothing', () => {
      expect(offersFor({ ...shulchan, pluralOnly: true }, 'שֻׁלְחָן', table)).toEqual([]);
    });
  });
});
