import { describe, expect, test } from 'vitest';
import type { NounDraft } from '../parts-of-speech/noun.ts';
import { pluralHints } from './plural-hints.ts';

const table = [{ english: 'table' }];

const shulchan: NounDraft = {
  gender: 'm',
  pluralOnly: false,
  plural: 'שֻׁלְחָנוֹת',
  feminine: '',
  femininePlural: '',
};

describe('pluralHints', () => {
  test('suggests an irregular plural, with the answer its gender agrees with', () => {
    expect(pluralHints(shulchan, 'שֻׁלְחָן', table)).toEqual([
      {
        plural: 'שֻׁלְחָנוֹת',
        reason: 'masculine-with-ot',
        answer: 'שֻׁלְחָנוֹת טוֹבִים',
        prompt: 'good tables',
      },
    ]);
  });

  describe('for a regular plural', () => {
    test('suggests nothing', () => {
      expect(pluralHints({ ...shulchan, plural: 'כְּלָבִים' }, 'כֶּלֶב', table)).toEqual([]);
    });
  });

  describe('for a feminine counterpart with an irregular plural', () => {
    test('suggests it as feminine', () => {
      expect(
        pluralHints(
          { ...shulchan, plural: 'כְּלָבִים', feminine: 'כַּלְבָּה', femininePlural: 'כַּלְבִּים' },
          'כֶּלֶב',
          table,
        ),
      ).toEqual([
        { plural: 'כַּלְבִּים', reason: 'feminine-with-im', answer: 'כַּלְבִּים טוֹבוֹת', prompt: '' },
      ]);
    });
  });

  describe('for the same plural typed under both genders', () => {
    test('suggests it once', () => {
      // A slip, but one that would otherwise show the hint twice.
      expect(
        pluralHints({ ...shulchan, feminine: 'כַּלְבָּה', femininePlural: 'שֻׁלְחָנוֹת' }, 'שֻׁלְחָן', table),
      ).toEqual([
        {
          plural: 'שֻׁלְחָנוֹת',
          reason: 'masculine-with-ot',
          answer: 'שֻׁלְחָנוֹת טוֹבִים',
          prompt: 'good tables',
        },
      ]);
    });
  });

  describe('for a feminine noun', () => {
    test('ignores the counterpart typed under masculine', () => {
      expect(
        pluralHints(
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
        pluralHints({ ...shulchan, plural: 'בָּתִּים' }, 'בַּיִת', [{ english: 'house, home' }]),
      ).toEqual([{ plural: 'בָּתִּים', reason: 'changed-stem', answer: 'בָּתִּים', prompt: 'houses' }]);
    });
  });

  describe('for a meaning with a label', () => {
    test('puts “good” after the label', () => {
      expect(
        pluralHints({ ...shulchan, plural: 'רְחוֹבוֹת' }, 'רְחוֹב', [
          { english: '(Modern Israeli) street' },
        ]).map(({ prompt }) => prompt),
      ).toEqual(['(Modern Israeli) good streets']);
    });
  });

  describe('while the meanings are blank', () => {
    test('leaves the prompt blank', () => {
      expect(pluralHints(shulchan, 'שֻׁלְחָן', [{ english: ' ' }])).toEqual([
        { plural: 'שֻׁלְחָנוֹת', reason: 'masculine-with-ot', answer: 'שֻׁלְחָנוֹת טוֹבִים', prompt: '' },
      ]);
    });
  });

  describe('for several meanings', () => {
    test('prompts with the first', () => {
      expect(
        pluralHints(shulchan, 'שֻׁלְחָן', [{ english: '' }, { english: 'table' }, { english: 'desk' }]),
      ).toEqual([
        {
          plural: 'שֻׁלְחָנוֹת',
          reason: 'masculine-with-ot',
          answer: 'שֻׁלְחָנוֹת טוֹבִים',
          prompt: 'good tables',
        },
      ]);
    });
  });

  describe('while the gender is unchosen', () => {
    test('suggests nothing', () => {
      expect(pluralHints({ ...shulchan, gender: undefined }, 'שֻׁלְחָן', table)).toEqual([]);
    });
  });

  describe('for a noun that is only plural', () => {
    test('suggests nothing', () => {
      expect(pluralHints({ ...shulchan, pluralOnly: true }, 'שֻׁלְחָן', table)).toEqual([]);
    });
  });
});
