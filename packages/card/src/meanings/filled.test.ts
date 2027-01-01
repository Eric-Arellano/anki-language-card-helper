import { describe, expect, test } from 'vitest';
import { offered, TO_MEAN, TO_SAY } from '../testing/meaning-lines.ts';
import { completeVerbMeanings, filledMeanings } from './filled.ts';

describe('completeVerbMeanings', () => {
  describe('while a filled meaning’s preposition is unchosen', () => {
    test('returns it without one', () => {
      expect(
        completeVerbMeanings([{ english: 'to keep', preposition: 'את' }, { english: 'to guard' }]),
      ).toStrictEqual([{ english: 'to keep', preposition: 'את' }, { english: 'to guard' }]);
    });
  });

  describe('while every meaning is blank', () => {
    test('returns nothing', () => {
      expect(completeVerbMeanings([{ english: ' ', preposition: 'את' }])).toBeUndefined();
    });
  });
});

describe('filledMeanings', () => {
  test('leaves out blank rows and definitions off the card, and what a definition was', () => {
    expect(
      filledMeanings([
        { english: ' to tell ' },
        { english: ' ' },
        offered(TO_SAY),
        offered(TO_MEAN, { onCard: 'chosen', preposition: 'none' }),
      ]),
    ).toStrictEqual([{ english: 'to tell' }, { english: TO_MEAN, preposition: 'none' }]);
  });
});
