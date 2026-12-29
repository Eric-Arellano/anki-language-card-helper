import { describe, expect, test } from 'vitest';
import { fieldTexts } from './note-text.ts';
import { kelev, lalechet } from './testing/check-requests.ts';

describe('fieldTexts', () => {
  test('gives each field’s text a line per line, leaving out media and blank fields', () => {
    expect(fieldTexts(kelev)).toEqual({
      word: 'כלב',
      wordPointed: 'כֶּלֶב',
      meanings: 'dog',
      gender: 'm',
      forms: 'f: כַּלְבָּה\nm.pl: כְּלָבִים\nf.pl: כְּלָבוֹת',
      variant1Prompt: 'female dog',
      variant1Answer: 'כַּלְבָּה',
    });
  });

  test('sends Notes, and leaves out the composed Answer', () => {
    expect(
      fieldTexts({
        ...kelev,
        fields: { ...kelev.fields, comments: 'a pet', answer: 'כלב טוב' },
      }),
    ).toEqual({
      ...fieldTexts(kelev),
      comments: 'a pet',
    });
  });

  describe('when the note is a verb', () => {
    test('gives each meaning numbered, with its preposition in brackets', () => {
      expect(fieldTexts(lalechet).meanings).toBe(
        '1. to walk, go [ל]\n2. to happen, go on [none]\n3. to go away, depart [none]\n4. to go away from, leave (a place) [מ]',
      );
    });
  });
});
