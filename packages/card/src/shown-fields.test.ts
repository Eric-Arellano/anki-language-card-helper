import { describe, expect, test } from 'vitest';
import { fieldsShownFor } from './shown-fields.ts';

const hintExamplesAndComments = ['readingHint', 'examples', 'comments'];
const trickyForms = [
  'trickyForm1Prompt',
  'trickyForm1Answer',
  'trickyForm2Prompt',
  'trickyForm2Answer',
];

describe('fieldsShownFor', () => {
  describe('before there is a part of speech', () => {
    test('shows none', () => {
      expect(fieldsShownFor(undefined)).toEqual([]);
    });
  });

  describe.each(['noun', 'verb', 'adjective', 'phrase'] as const)('for a %s', (partOfSpeech) => {
    test('shows tricky forms but not forms', () => {
      expect(fieldsShownFor(partOfSpeech)).toEqual([...hintExamplesAndComments, ...trickyForms]);
    });
  });

  describe('for an adverb', () => {
    test('shows neither forms nor tricky forms', () => {
      expect(fieldsShownFor('adverb')).toEqual(hintExamplesAndComments);
    });
  });

  describe.each(['preposition', 'other'] as const)('for a word that is a %s', (partOfSpeech) => {
    test('shows forms and tricky forms', () => {
      expect(fieldsShownFor(partOfSpeech)).toEqual([
        ...hintExamplesAndComments,
        ...trickyForms,
        'forms',
      ]);
    });
  });
});
