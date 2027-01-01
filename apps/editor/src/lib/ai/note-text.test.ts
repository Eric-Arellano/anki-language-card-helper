import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { fieldTexts, noteText } from './note-text.ts';
import { kelev, kelevWithExamples, lalechet } from './testing/check-requests.ts';

describe('fieldTexts', () => {
  test('gives each field’s text a line per line, leaving out media, blank fields and Answer', () => {
    expect(fieldTexts(kelev)).toEqual({
      word: 'כלב',
      wordPointed: 'כֶּלֶב',
      meanings: 'dog',
      gender: 'm',
      forms: 'f: כַּלְבָּה\nm.pl: כְּלָבִים\nf.pl: כְּלָבוֹת',
      trickyForm1Prompt: 'female dog',
      trickyForm1Answer: 'כַּלְבָּה',
    });
  });
});

describe('noteText', () => {
  test('gives a field a line, and one of several lines a block', () => {
    expect(noteText(kelevWithExamples)).toBe(
      [
        'Part of speech: noun',
        'Word: כלב',
        'Word pointed: כֶּלֶב',
        'Meanings: dog',
        'Gender: m (masculine)',
        'Forms:',
        '  f: כַּלְבָּה',
        '  m.pl: כְּלָבִים',
        '  f.pl: כְּלָבוֹת',
        'Tricky form 1 prompt: female dog',
        'Tricky form 1 answer: כַּלְבָּה',
        'Examples:',
        '  - Hebrew: הכלב שלי גדולה.',
        '    English: My dog is big.',
        '  - Hebrew: יש לי כלב.',
      ].join('\n'),
    );
  });

  test('gives a verb’s past, binyan and root, and its meanings numbered with their prepositions', () => {
    const fields = { ...lalechet.fields, answerPointed: 'לָלֶכֶת הָלַךְ' };
    expect(noteText({ ...lalechet, fields })).toBe(
      [
        'Part of speech: verb',
        'Word: ללכת',
        'Word pointed: לָלֶכֶת',
        'Answer pointed: לָלֶכֶת הָלַךְ',
        'Meanings:',
        '  1. to walk, go [ל]',
        '  2. to happen, go on [none]',
        '  3. to go away, depart [none]',
        '  4. to go away from, leave (a place) [מ]',
        "Binyan: pa'al",
        'Root: ה־ל־ך',
        'Forms:',
        '  past: הָלַךְ',
        '  pres: הוֹלֵךְ',
        '  fut: יֵלֵךְ',
      ].join('\n'),
    );
  });

  test('gives the Reading hint, a second tricky form and the Comments', () => {
    const { word, wordPointed, comments } = fromAnkiFields(realNote('אמא'));
    const fields = {
      word,
      wordPointed,
      readingHint: 'אמא שלי',
      trickyForm2Prompt: 'mothers',
      trickyForm2Answer: 'אִמָּהוֹת',
      comments,
    };
    expect(noteText({ partOfSpeech: 'noun', fields })).toBe(
      [
        'Part of speech: noun',
        'Word: אמא',
        'Word pointed: אִמָּא',
        'Reading hint: אמא שלי',
        'Tricky form 2 prompt: mothers',
        'Tricky form 2 answer: אִמָּהוֹת',
        'Comments: Formal spelling: אימא',
      ].join('\n'),
    );
  });

  test.each([
    ['f', 'feminine'],
    ['mf', 'both'],
  ])('spells out the gender %s', (gender, name) => {
    expect(noteText({ partOfSpeech: 'noun', fields: { gender } })).toBe(
      `Part of speech: noun\nGender: ${gender} (${name})`,
    );
  });
});
