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

function offersFor(noun: NounDraft, wordPointed: string, meanings: MeaningLine[]) {
  return trickyFormOffers({
    ...emptyInputsDraft(),
    partOfSpeech: 'noun',
    noun,
    wordPointed,
    meanings,
  });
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
          { ...shulchan, plural: 'כְּלָבִים', feminine: 'כַּלְבָּה', femininePlural: 'כַּלְבִּים' },
          'כֶּלֶב',
          table,
        ),
      ).toEqual([
        {
          form: 'כַּלְבִּים',
          reason: { kind: 'feminine-with-im', singular: 'כַּלְבָּה' },
          answer: 'כַּלְבִּים טוֹבוֹת',
          prompt: '',
        },
      ]);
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
        trickyFormOffers({
          ...emptyInputsDraft(),
          partOfSpeech: 'adjective',
          noun: shulchan,
          wordPointed: 'שֻׁלְחָן',
        }),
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
