import { describe, expect, test } from 'vitest';
import { readingHintHasEnglish } from './hints.ts';

describe('readingHintHasEnglish', () => {
  test.each([
    ['all in English', 'something you read'],
    ['partly in English', 'קראתי ספר (book)'],
    ['with English inside HTML', 'קראתי <b>book</b>'],
  ])('flags a hint %s', (_, hint) => {
    expect(readingHintHasEnglish(hint)).toBe(true);
  });

  test.each([
    ['blank', ''],
    ['in Hebrew', 'קראתי ספר'],
    ['in Hebrew with HTML', '<b>קראתי</b>&nbsp;ספר<br>'],
  ])('accepts a hint %s', (_, hint) => {
    expect(readingHintHasEnglish(hint)).toBe(false);
  });
});
