import type { Example } from '@anki-hebrew/card/examples.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import examplesSefer from '@anki-hebrew/tests/fixtures/claude/examples-sefer.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { writeExamples } from '#lib/ai/examples.ts';
import { EXAMPLES_CASES, type ExamplesCase } from './cases.ts';
import { exampleProblems, gradeExamples } from './grade.ts';

function caseNamed(name: string): ExamplesCase {
  const found = EXAMPLES_CASES.find((each) => each.name === name);
  if (found === undefined) throw new Error(`No case named ${name}`);
  return found;
}

const sefer = caseNamed('ספר');

describe('gradeExamples', () => {
  test('lists the answer to read, with nothing wrong', async () => {
    const answer = await writeExamples(sefer.request, fakeClaude(examplesSefer));
    expect(gradeExamples(sefer, answer)).toEqual({
      problems: [],
      lines: [
        'ספר:',
        "  אני קורא ספר מעניין | I'm reading an interesting book",
        '  ספר בישול | cookbook',
        '  הספרים על המדף | the books are on the shelf',
      ],
    });
  });
});

describe('exampleProblems', () => {
  function problems(name: string, written: Example[], held: Example[] = []): string[] {
    return exampleProblems(name, caseNamed(name).inputs, { held, written });
  }
  const reading = { hebrew: 'אני קורא ספר.', english: 'I am reading a book.' };
  const keeping = { hebrew: 'שמרתי את המכתב.', english: 'I kept the letter.' };
  const guarding = { hebrew: 'היא שומרת על הילדים.', english: 'She looks after the kids.' };

  test('names a word that got no examples', () => {
    expect(problems('ספר', [])).toEqual(['NO EXAMPLES ספר']);
  });

  test('names an example that doesn’t use the word', () => {
    const other = { hebrew: 'יש לי כלב.', english: 'I have a dog.' };
    expect(problems('ספר', [reading, other])).toEqual(['WITHOUT WORD ספר: יש לי כלב.']);
  });

  test('passes a verb whose every preposition is shown, by an example it already had too', () => {
    expect(problems('לשמור', [keeping, guarding])).toEqual([]);
    expect(problems('לשמור', [guarding], [keeping])).toEqual([]);
  });

  test('names a preposition that no example shows', () => {
    expect(problems('לשמור', [keeping])).toEqual(['NOT SHOWN לשמור: על']);
  });

  test('doesn’t take the ל of an infinitive for the preposition', () => {
    const infinitive = { hebrew: 'אני צריך לחכות.', english: 'I need to wait.' };
    expect(problems('לחכות', [infinitive])).toEqual(['NOT SHOWN לחכות: ל']);
  });

  test.each([
    ['Hebrew', { hebrew: 'אני קורא ספר!', english: 'I read a book.' }],
    ['English', { hebrew: 'אני קוראת ספר.', english: 'I am reading a book!' }],
  ])('names an example whose %s is the same as another’s', (_, example) => {
    expect(problems('ספר', [example], [reading])).toEqual([
      `ALIKE ספר: ${example.hebrew} | ${example.english}`,
    ]);
  });
});
