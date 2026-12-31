import { describe, expect, test } from 'vitest';
import { answerTov, pluralWithTov, pointedAnswerTov } from './tov.ts';

describe('pluralWithTov', () => {
  test.each([
    ['אָבוֹת', 'm', 'אָבוֹת טוֹבִים'],
    ['שָׁנִים', 'f', 'שָׁנִים טוֹבוֹת'],
  ] as const)('gives %s the טוב of gender %s', (plural, gender, answer) => {
    expect(pluralWithTov(plural, gender)).toBe(answer);
  });
});

describe('answerTov', () => {
  describe('for a noun with a singular', () => {
    test.each([
      ['m', 'טוב'],
      ['f', 'טובה'],
      ['mf', 'טוב'],
    ] as const)('answers %s with %s', (gender, tov) => {
      expect(answerTov({ gender, pluralOnly: false })).toBe(tov);
    });
  });

  describe('for a noun that is only plural', () => {
    test.each([
      ['m', 'טובים'],
      ['f', 'טובות'],
      ['mf', 'טובים'],
    ] as const)('answers %s with %s', (gender, tov) => {
      expect(answerTov({ gender, pluralOnly: true })).toBe(tov);
    });
  });
});

describe('pointedAnswerTov', () => {
  test.each([
    [{ gender: 'm', pluralOnly: false }, 'טוֹב'],
    [{ gender: 'f', pluralOnly: false }, 'טוֹבָה'],
    [{ gender: 'm', pluralOnly: true }, 'טוֹבִים'],
    [{ gender: 'f', pluralOnly: true }, 'טוֹבוֹת'],
  ] as const)('answers %o with %s', (noun, tov) => {
    expect(pointedAnswerTov(noun)).toBe(tov);
  });
});
