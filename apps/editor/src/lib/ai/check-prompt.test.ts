import { FIELDS } from '@anki-hebrew/anki/note-type.ts';
import type { Homograph } from '@anki-hebrew/card/reading-hint/homographs.ts';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, guidanceText, TRICKY_FORMS_HELP } from '#lib/field-help.ts';
import { checkPrompt } from './check-prompt.ts';
import { noteText } from './note-text.ts';
import { kelev, lalechet } from './testing/check-requests.ts';
import { PREPOSITION_RULES } from './verb-prepositions.ts';

// The other readings of דלק.
const delekHomographs: Homograph[] = [
  {
    pointed: 'דָּלַק',
    form: 'past for he',
    partOfSpeech: 'verb',
    definitions: ['to burn', 'to chase'],
  },
  { pointed: 'דָּלָק', partOfSpeech: 'noun', definitions: ['marten'] },
];

describe('checkPrompt', () => {
  test('sends just the note’s text when its spelling has no other reading', () => {
    expect(checkPrompt(kelev, []).user).toBe(noteText(kelev));
  });

  test('lists the homographs after the fields', () => {
    expect(checkPrompt(kelev, delekHomographs).user).toBe(
      [
        noteText(kelev),
        'Without niqqud, its spelling could also be:',
        '- דָּלַק (verb): to burn; to chase',
        '- דָּלָק (noun): marten',
      ].join('\n'),
    );
  });

  test('judges against the editor’s help for the part of speech', () => {
    const { system } = checkPrompt(lalechet, []);
    expect(system).toContain(guidanceText(FIELD_HELP.examples.verb));
    expect(system).toContain(guidanceText(FIELD_HELP.readingHint.verb));
    expect(system).toContain(TRICKY_FORMS_HELP);
    expect(system).toContain(guidanceText(FIELD_HELP.comments));
  });

  test.each([
    ['how its brackets are studied', 'No card shows [none]'],
    ['what counts as a preposition', PREPOSITION_RULES],
    ['a wrong preposition as a fault', 'a preposition the verb doesn’t take'],
    ['a preposition not chosen as no fault', '- A meaning whose preposition is [not chosen]'],
  ])('tells Claude only of a verb: %s', (_, rule) => {
    expect(checkPrompt(lalechet, []).system).toContain(rule);
    expect(checkPrompt(kelev, []).system).not.toContain(rule);
  });

  test('takes findings only on the fields the learner or Claude wrote, Gender and Binyan', () => {
    const { schema } = checkPrompt(kelev, []);
    const judged = Object.values(FIELDS)
      .map(({ name }) => name)
      .filter(
        (field) =>
          schema.safeParse({ findings: [{ field, problem: 'Wrong.', rewrite: null }] }).success,
      );
    expect(new Set(judged)).toEqual(
      new Set([
        'Meanings',
        'Gender',
        'Binyan',
        'Reading hint',
        'Tricky form 1 prompt',
        'Tricky form 1 answer',
        'Tricky form 2 prompt',
        'Tricky form 2 answer',
        'Examples',
        'Comments',
      ]),
    );
  });
});
