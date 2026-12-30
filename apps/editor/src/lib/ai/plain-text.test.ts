import { describe, expect, test } from 'vitest';
import { isPlainLine, isUnpointedHebrew } from './plain-text.ts';

describe('isPlainLine', () => {
  test.each([
    ['English', 'I read a book', true],
    ['nothing but space', ' ', false],
    ['a <', 'one < two', false],
    ['a >', 'two > one', false],
    ['an ampersand', 'a book & a notebook', false],
    ['a line feed', 'a book\na notebook', false],
    ['a carriage return', 'a book\ra notebook', false],
  ])('of %s', (_, text, expected) => {
    expect(isPlainLine(text)).toBe(expected);
  });
});

describe('isUnpointedHebrew', () => {
  test.each([
    ['Hebrew', 'קראתי ספר', true],
    ['Hebrew that isn’t a plain line', 'קראתי <b>ספר</b>', false],
    ['Hebrew beside a line break', 'קראתי\nספר', false],
    ['no Hebrew', '2026', false],
    ['Hebrew beside English', 'קראתי book', false],
    ['niqqud', 'קָרָאתִי סֵפֶר', false],
  ])('of %s', (_, text, expected) => {
    expect(isUnpointedHebrew(text)).toBe(expected);
  });
});
