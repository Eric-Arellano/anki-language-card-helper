import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { suggest } from '#lib/ai/suggest.ts';
import { NotSavedError, withSavedAnswers } from './answers.ts';
import { SUGGEST_CASES } from './suggest/cases.ts';

const [first, second] = SUGGEST_CASES.map(({ request }) => request);
if (first === undefined || second === undefined) throw new Error('There are too few cases');

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'eval-answers-'));
});
afterEach(() => rmSync(directory, { recursive: true }));

describe('withSavedAnswers', () => {
  function saving(claude: ClaudeMessages | undefined, run = 0) {
    const onanswer = vi.fn();
    return { onanswer, messages: withSavedAnswers(claude, { directory, run, onanswer }) };
  }

  test('pays for a request once, and then answers it without Claude', async () => {
    const paid = saving(fakeClaude(suggestSefer));
    const answer = await suggest(first, paid.messages);
    expect(paid.onanswer).toHaveBeenCalledWith(
      expect.objectContaining({ message: suggestSefer }),
      true,
    );

    const free = saving(undefined);
    expect(await suggest(first, free.messages)).toEqual(answer);
    expect(free.onanswer).toHaveBeenCalledWith(
      expect.objectContaining({ message: suggestSefer }),
      false,
    );
  });

  test.each([
    ['another request', second, 0],
    ['another run of the same one', first, 1],
  ])('has no answer saved for %s', async (_, request, run) => {
    await suggest(first, saving(fakeClaude(suggestSefer)).messages);
    await expect(suggest(request, saving(undefined, run).messages)).rejects.toThrow(NotSavedError);
  });
});
