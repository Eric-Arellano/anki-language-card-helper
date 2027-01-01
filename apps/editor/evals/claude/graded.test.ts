import { claudeMessage, fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import { describe, expect, test } from 'vitest';
import { writeExamples } from '#lib/ai/examples.ts';
import { NotSavedError } from './answers.ts';
import { EXAMPLES_CASES } from './examples/cases.ts';
import { gradeExamples } from './examples/grade.ts';
import { type EvalCase, gradeCase } from './graded.ts';

const [waiting] = EXAMPLES_CASES;
if (waiting === undefined) throw new Error('There are no cases');
const evalCase: EvalCase = {
  name: waiting.name,
  grade: async (claude) => gradeExamples(waiting, await writeExamples(waiting.request, claude)),
};

describe('gradeCase', () => {
  test('counts a failed call as a problem of its case', async () => {
    const cutOff = fakeClaude(claudeMessage('max_tokens', []));
    expect(await gradeCase(evalCase, cutOff)).toEqual({
      problems: ['FAILED לחכות: AiError: Claude’s answer was cut off. Try again.'],
      lines: [],
    });
  });

  test('gives no grade to a case whose answer isn’t saved', async () => {
    const unsaved = {
      create: async () => {
        throw new NotSavedError();
      },
    };
    expect(await gradeCase(evalCase, unsaved)).toBeUndefined();
  });
});
