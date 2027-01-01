// Asks Claude in batches, which cost half as much and take up to a day, though usually under an hour. Each
// batch under way is noted in a folder that every worktree shares, so that a run that was interrupted, or
// another worktree's, waits for its answers rather than paying for them again.

import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type Anthropic from '@anthropic-ai/sdk';
import { requestHash, saveAnswer, saveJson } from '../../evals/claude/answers.ts';
import { withCachedSystem } from '../../evals/claude/prompt-cache.ts';

type Request = Anthropic.Beta.MessageCreateParamsNonStreaming;

// The slice of the SDK this uses, so a test can fake it.
export type ClaudeBatches = Pick<
  Anthropic['beta']['messages']['batches'],
  'create' | 'retrieve' | 'results'
>;

type PendingBatch = { id: string; requests: readonly Request[] };

export type BatchFolders = { answers: string; pending: string };

function pendingFiles({ pending }: BatchFolders): string[] {
  if (!existsSync(pending)) return [];
  return readdirSync(pending)
    .filter((name) => name.endsWith('.json'))
    .map((name) => join(pending, name));
}

export function hasPendingBatches(folders: BatchFolders): boolean {
  return pendingFiles(folders).length > 0;
}

/** Starts a batch, whose answers `collectBatches` then saves. */
export async function startBatch(
  requests: readonly Request[],
  batches: ClaudeBatches,
  folders: BatchFolders,
): Promise<void> {
  const { id } = await batches.create(
    {
      requests: requests.map((request) => ({
        custom_id: requestHash(request),
        params: withCachedSystem(request, '1h'),
      })),
    },
    // A retry after a lost reply would start a second batch, and pay for both.
    { maxRetries: 0 },
  );
  saveJson(join(folders.pending, `${id}.json`), { id, requests } satisfies PendingBatch);
  console.log(`Batch ${id}: asked ${requests.length}`);
}

/** Waits for every batch under way and saves its answers. One that failed is free, and isn't saved. */
export async function collectBatches(
  batches: ClaudeBatches,
  folders: BatchFolders,
  { pollMs = 30_000 }: { pollMs?: number } = {},
): Promise<void> {
  for (const file of pendingFiles(folders)) {
    const { id, requests }: PendingBatch = JSON.parse(readFileSync(file, 'utf8'));
    let batch = await batches.retrieve(id);
    while (batch.processing_status !== 'ended') {
      await sleep(pollMs);
      batch = await batches.retrieve(id);
    }

    const byHash = new Map(requests.map((request) => [requestHash(request), request]));
    const failures: string[] = [];
    for await (const { custom_id, result } of await batches.results(id)) {
      const request = byHash.get(custom_id);
      if (request === undefined) continue;
      if (result.type === 'succeeded') {
        const answer = { askedAt: batch.created_at, request, message: result.message };
        saveAnswer(folders.answers, 0, answer);
      } else {
        failures.push(result.type === 'errored' ? result.error.error.message : result.type);
      }
    }
    // Only now, so that a run that stops before here collects the batch again.
    rmSync(file, { force: true });
    if (failures.length > 0) {
      console.warn(`${failures.length} failed: ${[...new Set(failures)].join('; ')}`);
    }
  }
}
