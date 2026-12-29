import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, guidanceText, VARIANTS_HELP } from '#lib/field-help.ts';
import { checkPrompt } from './check-prompt.ts';
import { kelev, kelevWithExamples, lalechet } from './testing/check-requests.ts';
import { PREPOSITION_RULES } from './verb-prepositions.ts';

const seferHomographs: Homograph[] = [
  { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
  { pointed: 'סָפַר', form: 'past for he', partOfSpeech: 'verb', definitions: ['to count'] },
];

function answer(findings: { field: string; problem: string; rewrite: string | null }[]) {
  return { findings };
}

describe('checkPrompt', () => {
  test('sends the note’s text, a field a line, with the gender spelled out', () => {
    expect(checkPrompt(kelevWithExamples, []).user).toBe(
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
        'Variant 1 prompt: female dog',
        'Variant 1 answer: כַּלְבָּה',
        'Examples:',
        '  - Hebrew: הכלב שלי גדולה.',
        '    English: My dog is big.',
        '  - Hebrew: יש לי כלב.',
      ].join('\n'),
    );
  });

  test('lists the homographs after the fields', () => {
    expect(checkPrompt(kelev, seferHomographs).user).toMatch(
      /\nVariant 1 answer: כַּלְבָּה\nWithout niqqud, its spelling could also be:\n- סַפָּר \(noun\): barber\n- סָפַר \(verb\): to count$/,
    );
  });

  test('judges against the editor’s help for the part of speech', () => {
    const { system } = checkPrompt({ ...kelev, partOfSpeech: 'verb' }, []);
    expect(system).toContain(guidanceText(FIELD_HELP.examples.verb));
    expect(system).toContain(guidanceText(FIELD_HELP.writingHint.verb));
    expect(system).toContain(guidanceText(FIELD_HELP.readingHint.verb));
    expect(system).toContain(VARIANTS_HELP);
  });

  describe('when the note is a verb', () => {
    test('sends its past in its answer with niqqud, after the pointed word', () => {
      const withPast = {
        ...lalechet,
        fields: { ...lalechet.fields, answerPointed: 'לָלֶכֶת הָלַךְ' },
      };
      expect(checkPrompt(withPast, []).user).toContain(
        'Word pointed: לָלֶכֶת\nAnswer pointed: לָלֶכֶת הָלַךְ\n',
      );
    });

    test('says what the brackets hold, by the rules the examples were written by', () => {
      const { system, user } = checkPrompt(lalechet, []);
      expect(user).toContain('Meanings:\n  1. to walk, go [ל]\n  2. to happen, go on [none]');
      expect(system).toContain('ends in the preposition the verb takes in that meaning');
      expect(system).toContain(PREPOSITION_RULES);
    });

    test('marks a meaning whose preposition is “Not sure”, and says to leave it alone', () => {
      const unsure = { ...lalechet, fields: { ...lalechet.fields, meanings: 'to walk, go' } };
      const { system, user } = checkPrompt(unsure, []);
      expect(user).toContain('Meanings: 1. to walk, go [not chosen]');
      expect(system).toContain('- A meaning whose preposition is [not chosen].');
    });
  });

  describe('when the note is not a verb', () => {
    test('leaves out the rules for prepositions', () => {
      expect(checkPrompt(kelev, []).system).not.toContain(PREPOSITION_RULES);
    });
  });

  test('leaves niqqud and blank fields alone, and allows no findings', () => {
    const { system } = checkPrompt(kelev, []);
    expect(system).toContain('Niqqud. It comes from Wiktionary, so never comment on it');
    expect(system).toContain('never ask for one to be filled');
    expect(system).toContain('Most notes have none, and then the right answer is no findings.');
  });

  test('asks for findings only on the fields the human or Claude wrote, Gender and Binyan', () => {
    const { schema } = checkPrompt(kelev, []);
    const finding = { problem: 'Wrong.', rewrite: null };
    expect(schema.safeParse(answer([{ ...finding, field: 'Gender' }])).success).toBe(true);
    expect(schema.safeParse(answer([{ ...finding, field: 'Examples' }])).success).toBe(true);
    expect(schema.safeParse(answer([{ ...finding, field: 'Word pointed' }])).success).toBe(false);
    expect(schema.safeParse(answer([{ ...finding, field: 'Comments' }])).success).toBe(true);
    expect(schema.safeParse(answer([{ ...finding, field: 'Meanings' }])).success).toBe(true);
    expect(schema.safeParse(answer([{ ...finding, field: 'Root' }])).success).toBe(false);
  });

  test('says whose wording the fields may be, and judges only a meaning that is wrong', () => {
    const { system } = checkPrompt(kelev, []);
    expect(system).toContain('its niqqud, Gender, Binyan, Root and Forms come from Wiktionary');
    expect(system).toContain('wording may be their own, Wiktionary’s or Claude’s');
    expect(system).toContain('or had Claude suggest the Examples, Writing hint or Reading');
    expect(system).toContain('A meaning in the Meanings that the word, as it is pointed');
    expect(system).toContain('A meaning that is right, however it is worded');
  });
});
