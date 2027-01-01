import type { Homograph } from '@anki-hebrew/card/reading-hint/homographs.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import checkKelevPlanted from '@anki-hebrew/tests/fixtures/claude/check-kelev-planted.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { checkNote, toNoteCheck } from './check.ts';
import { checkPrompt } from './check-prompt.ts';
import type { CheckRequest } from './note-text.ts';
import { kelev, kelevWithExamples } from './testing/check-requests.ts';

function answer(findings: { field: string; problem: string; rewrite: string | null }[]) {
  return { findings };
}

describe('toNoteCheck', () => {
  test('keys each finding by field, keeping its rewrite', () => {
    expect(
      toNoteCheck(
        answer([
          {
            field: 'Examples',
            problem: ' כלב is masculine, so גדולה should be גדול. ',
            rewrite: ' הכלב שלי גדול. — My dog is big. ',
          },
          { field: 'Gender', problem: 'The examples treat it as feminine.', rewrite: null },
        ]),
        kelevWithExamples,
      ),
    ).toEqual({
      findings: [
        {
          field: 'examples',
          problem: 'כלב is masculine, so גדולה should be גדול.',
          rewrite: 'הכלב שלי גדול. — My dog is big.',
        },
        { field: 'gender', problem: 'The examples treat it as feminine.' },
      ],
    });
  });

  test('keeps a finding on the Meanings, which the learner chose', () => {
    expect(
      toNoteCheck(
        answer([{ field: 'Meanings', problem: 'כלב is a dog, not a cat.', rewrite: 'dog' }]),
        { ...kelev, fields: { ...kelev.fields, meanings: 'cat' } },
      ),
    ).toEqual({
      findings: [{ field: 'meanings', problem: 'כלב is a dog, not a cat.', rewrite: 'dog' }],
    });
  });

  describe('when a rewrite repeats its whole field', () => {
    test('drops the finding', () => {
      expect(
        toNoteCheck(answer([{ field: 'Meanings', problem: 'Wrong.', rewrite: ' dog ' }]), kelev),
      ).toEqual({ findings: [] });
    });
  });

  describe('when a rewrite repeats a line of the Examples', () => {
    test.each([
      ['as it is', 'יש לי כלב.'],
      ['with a hyphen and other spacing', 'הכלב שלי גדולה.  -  My dog is big.'],
      ['with an en dash', 'הכלב שלי גדולה. – My dog is big.'],
    ])('drops the finding, which fixes nothing: %s', (_, rewrite) => {
      expect(
        toNoteCheck(
          answer([{ field: 'Examples', problem: 'The Hebrew is only one word.', rewrite }]),
          kelevWithExamples,
        ),
      ).toEqual({ findings: [] });
    });
  });

  describe('when a rewrite keeps one line of a field and drops the rest', () => {
    test('keeps the finding', () => {
      expect(
        toNoteCheck(answer([{ field: 'Meanings', problem: 'כלב is not a cat.', rewrite: 'dog' }]), {
          ...kelev,
          fields: { ...kelev.fields, meanings: 'dog<br>cat' },
        }),
      ).toEqual({
        findings: [{ field: 'meanings', problem: 'כלב is not a cat.', rewrite: 'dog' }],
      });
    });
  });

  describe('when a finding names a field the note leaves blank', () => {
    test('drops it', () => {
      expect(
        toNoteCheck(
          answer([{ field: 'Reading hint', problem: 'Add a hint.', rewrite: 'כלב נובח' }]),
          kelev,
        ),
      ).toEqual({ findings: [] });
    });
  });

  describe('when a finding names a field Claude may not judge', () => {
    test('drops it', () => {
      expect(
        toNoteCheck(answer([{ field: 'Word pointed', problem: 'Wrong.', rewrite: null }]), kelev),
      ).toEqual({ findings: [] });
    });
  });

  test.each([
    ['a blank problem', ' '],
    ['a < in the problem', 'כלב < כלבה'],
    ['a > in the problem', 'כלב > כלבה'],
    ['a line feed in the problem', 'Wrong.\nUse גדול.'],
    ['a carriage return in the problem', 'Wrong.\rUse גדול.'],
  ])('drops a finding with %s', (_, problem) => {
    expect(toNoteCheck(answer([{ field: 'Gender', problem, rewrite: null }]), kelev)).toEqual({
      findings: [],
    });
  });

  test.each([
    ['niqqud', 'כֶּלֶב גָּדוֹל'],
    ['markup', 'הכלב <b>גדול</b>'],
  ])('drops a rewrite with %s, keeping its finding', (_, rewrite) => {
    expect(toNoteCheck(answer([{ field: 'Gender', problem: 'Wrong.', rewrite }]), kelev)).toEqual({
      findings: [{ field: 'gender', problem: 'Wrong.' }],
    });
  });
});

describe('checkNote', () => {
  test('sends the prompt, and finds each problem planted in a real note', async () => {
    const planted: CheckRequest = {
      ...kelev,
      fields: {
        ...kelev.fields,
        examples:
          '<bdi lang="he">ה<b>כלב</b> שלי גדולה ונחמדה.</bdi><span class="sep"> — </span>' +
          '<span lang="en">My dog is big and nice.</span><br>' +
          '<bdi lang="he">יש ל<b>כלב</b> שלנו הרבה אנרגיה.</bdi><span class="sep"> — </span>' +
          '<span lang="en">Our dog has a lot of energy.</span>',
        comments: 'כלב is feminine in spoken Hebrew.',
      },
    };
    const homographs: Homograph[] = [
      { pointed: 'כָּלֵב', partOfSpeech: 'noun', definitions: ['Caleb'] },
    ];
    const { create } = fakeClaude(checkKelevPlanted);
    expect(await checkNote(planted, homographs, { create })).toEqual({
      findings: [
        {
          field: 'examples',
          problem:
            'כלב is masculine, so the adjectives must be masculine: גדול ונחמד, not גדולה ונחמדה.',
          rewrite: 'הכלב שלי גדול ונחמד. — My dog is big and nice.',
        },
        {
          field: 'comments',
          problem: 'כלב is masculine in spoken Hebrew too; a female dog is כלבה.',
          rewrite: 'כלב is masculine; a female dog is כלבה.',
        },
      ],
    });
    const { system, user } = checkPrompt(planted, homographs);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ system, messages: [{ role: 'user', content: user }] }),
    );
  });
});
