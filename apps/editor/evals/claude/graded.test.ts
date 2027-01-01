import { claudeMessage, fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import { describe, expect, test } from 'vitest';
import { suggest } from '#lib/ai/suggest.ts';
import { NotSavedError } from './answers.ts';
import { type EvalCase, gradeCase } from './graded.ts';
import { SUGGEST_CASES } from './suggest/cases.ts';
import { gradeSuggestions } from './suggest/grade.ts';

const [waiting] = SUGGEST_CASES;
if (waiting === undefined) throw new Error('There are no cases');
const evalCase: EvalCase = {
  name: waiting.name,
  grade: async (claude) => gradeSuggestions(waiting, await suggest(waiting.request, claude)),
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
