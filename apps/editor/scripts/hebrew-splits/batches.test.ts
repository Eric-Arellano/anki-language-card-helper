import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import examplesSefer from '@anki-hebrew/tests/fixtures/claude/examples-sefer.json' with {
  type: 'json',
};
import type Anthropic from '@anthropic-ai/sdk';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { examplesPrompt } from '#lib/ai/examples.ts';
import { NotSavedError, requestHash, withSavedAnswers } from '../../evals/claude/answers.ts';
import { EXAMPLES_CASES } from '../../evals/claude/examples/cases.ts';
import {
  type BatchFolders,
  type ClaudeBatches,
  collectBatches,
  hasPendingBatches,
  startBatch,
} from './batches.ts';

type Request = Parameters<ClaudeMessages['create']>[0];

const requests = EXAMPLES_CASES.slice(0, 2).map((each): Request => {
  const { system, user } = examplesPrompt(each.request);
  return {
    model: 'claude-opus-5-6',
    max_tokens: 16000,
    system,
    messages: [{ role: 'user', content: user }],
  };
});
const [answered, failed] = requests;
if (answered === undefined || failed === undefined) throw new Error('There are too few cases');

let directory: string;
let folders: BatchFolders;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'hebrew-splits-'));
  folders = { answers: join(directory, 'answers'), pending: join(directory, 'pending') };
});
afterEach(() => rmSync(directory, { recursive: true }));

// A batch that is under way the first time it is asked about, and then answers only one request.
function fakeBatches() {
  const statuses = ['in_progress', 'ended'];
  return {
    create: vi.fn(async () => ({ id: 'msgbatch_1' })),
    retrieve: vi.fn(async () => ({
      processing_status: statuses.shift() ?? 'ended',
      created_at: '2027-01-01T12:00:00Z',
    })),
    results: vi.fn(async () =>
      (async function* () {
        yield { custom_id: requestHash(failed as Request), result: { type: 'expired' } };
        yield {
          custom_id: requestHash(answered as Request),
          result: { type: 'succeeded', message: examplesSefer },
        };
      })(),
    ),
  } as unknown as ClaudeBatches & { create: ReturnType<typeof vi.fn> };
}

function savedAnswer(request: Request): Promise<Anthropic.Beta.BetaMessage> {
  return withSavedAnswers(undefined, {
    directory: folders.answers,
    run: 0,
    onanswer: () => {},
  }).create(request);
}

describe('startBatch', () => {
  test('never retries, and notes the batch before its answers come', async () => {
    const batches = fakeBatches();
    await startBatch(requests, batches, folders);
    expect(batches.create).toHaveBeenCalledWith(expect.anything(), { maxRetries: 0 });
    expect(hasPendingBatches(folders)).toBe(true);
  });
});

describe('collectBatches', () => {
  test('saves the answers of a batch that another run started, and no failure', async () => {
    const batches = fakeBatches();
    await startBatch(requests, batches, folders);

    await collectBatches(batches, folders, { pollMs: 1 });
    expect(await savedAnswer(answered)).toEqual(examplesSefer);
    await expect(savedAnswer(failed)).rejects.toThrow(NotSavedError);
    expect(hasPendingBatches(folders)).toBe(false);
  });

  test('keeps the note of a batch whose answers it couldn’t read', async () => {
    const batches = fakeBatches();
    await startBatch(requests, batches, folders);
    batches.results = vi.fn().mockRejectedValue(new Error('Connection lost'));

    await expect(collectBatches(batches, folders, { pollMs: 1 })).rejects.toThrow(
      'Connection lost',
    );
    expect(existsSync(join(folders.pending, 'msgbatch_1.json'))).toBe(true);
  });
});
