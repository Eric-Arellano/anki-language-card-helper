import { describe, expect, test } from 'vitest';
import { fieldsShownFor } from './shown-fields.ts';

const hintExamplesAndComments = ['readingHint', 'examples', 'comments'];

describe('fieldsShownFor', () => {
  describe('before there is a part of speech', () => {
    test('shows none', () => {
      expect(fieldsShownFor(undefined)).toEqual([]);
    });
  });

  describe.each(['noun', 'verb', 'adjective', 'adverb', 'phrase'] as const)(
    'for a word that is a %s',
    (partOfSpeech) => {
      test('leaves out forms', () => {
        expect(fieldsShownFor(partOfSpeech)).toEqual(hintExamplesAndComments);
      });
    },
  );

  describe.each(['preposition', 'other'] as const)('for a word that is a %s', (partOfSpeech) => {
    test('shows forms', () => {
      expect(fieldsShownFor(partOfSpeech)).toEqual([...hintExamplesAndComments, 'forms']);
    });
  });
});
