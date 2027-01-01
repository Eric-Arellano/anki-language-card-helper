import { describe, expect, test } from 'vitest';
import { hasNiqqud, withoutDirectionControls } from './marks.ts';

describe('withoutDirectionControls', () => {
  test.each([
    ['an embedding', '\u202Bסקיני ג׳ינס\u202C', 'סקיני ג׳ינס'],
    ['an override', '\u202Eיָשְׁפֵה\u202C', 'יָשְׁפֵה'],
    ['an isolate', '\u2067זָוִית חַדָּה\u2069', 'זָוִית חַדָּה'],
    ['a mark', '\u200Fכֶּלֶב\u200E\u061C', 'כֶּלֶב'],
  ])('strips %s and keeps the points', (_, text, stripped) => {
    expect(withoutDirectionControls(text)).toBe(stripped);
  });
});

describe('hasNiqqud', () => {
  test.each([
    ['כֶּלֶב', true],
    ['כלב', false],
    ['ד־ב־ר', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasNiqqud(text)).toBe(expected);
  });
});
