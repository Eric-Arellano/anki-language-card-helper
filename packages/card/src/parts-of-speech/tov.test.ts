import { describe, expect, test } from 'vitest';
import { answerTov, pluralVariantAnswers, pointedAnswerTov } from './tov.ts';

describe('pluralVariantAnswers', () => {
  test.each([
    ['m', ['אָבוֹת טוֹבִים']],
    ['f', ['אָבוֹת טוֹבוֹת']],
    ['mf', ['אָבוֹת טוֹבִים', 'אָבוֹת טוֹבוֹת']],
  ] as const)('agrees with gender %s', (gender, answers) => {
    expect(pluralVariantAnswers(' אָבוֹת ', gender)).toEqual(answers);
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
