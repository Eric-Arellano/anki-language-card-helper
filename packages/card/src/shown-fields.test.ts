import { describe, expect, test } from 'vitest';
import { fieldsShownFor } from './shown-fields.ts';

const hintsExamplesAndComments = ['writingHint', 'readingHint', 'examples', 'comments'];
const variants = ['variant1Prompt', 'variant1Answer', 'variant2Prompt', 'variant2Answer'];

describe('fieldsShownFor', () => {
  describe('before there is a part of speech', () => {
    test('shows none', () => {
      expect(fieldsShownFor(undefined)).toEqual([]);
    });
  });

  describe.each(['noun', 'verb', 'adjective', 'phrase'] as const)('for a %s', (partOfSpeech) => {
    test('shows variants but not forms', () => {
      expect(fieldsShownFor(partOfSpeech)).toEqual([...hintsExamplesAndComments, ...variants]);
    });
  });

  describe('for an adverb', () => {
    test('shows neither forms nor variants', () => {
      expect(fieldsShownFor('adverb')).toEqual(hintsExamplesAndComments);
    });
  });

  describe.each(['preposition', 'other'] as const)('for a word that is a %s', (partOfSpeech) => {
    test('shows forms and variants', () => {
      expect(fieldsShownFor(partOfSpeech)).toEqual([
        ...hintsExamplesAndComments,
        ...variants,
        'forms',
      ]);
    });
  });
});
