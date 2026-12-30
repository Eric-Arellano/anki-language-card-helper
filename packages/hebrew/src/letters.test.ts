import { describe, expect, test } from 'vitest';
import { hasHebrewLetters, hasLatinLetters, isEnglish } from './letters.ts';

describe('hasHebrewLetters', () => {
  test('finds a letter, final forms included', () => {
    expect(hasHebrewLetters('a book, not ספר')).toBe(true);
    expect(hasHebrewLetters('ך')).toBe(true);
  });

  test('ignores points and punctuation alone', () => {
    expect(hasHebrewLetters('ְּ ־ ׳')).toBe(false);
    expect(hasHebrewLetters('a book')).toBe(false);
  });
});

describe('hasLatinLetters', () => {
  test('finds a letter in either case', () => {
    expect(hasLatinLetters('קראתי book')).toBe(true);
    expect(hasLatinLetters('קניתי TV')).toBe(true);
  });

  test('ignores Hebrew, digits and punctuation', () => {
    expect(hasLatinLetters('קראתי 3 ספרים, ב־2020')).toBe(false);
  });
});

describe('isEnglish', () => {
  test.each([
    ['dog', true],
    ['קניתי TV', false],
    ['כלב', false],
    [' 3?', false],
    ['', false],
  ])('of “%s” is %s', (text, expected) => {
    expect(isEnglish(text)).toBe(expected);
  });
});
