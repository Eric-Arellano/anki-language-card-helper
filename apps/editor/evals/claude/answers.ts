// Every answer Claude gives an eval is saved under a hash of the request that it answers. So asking
// again is free until something in the request changes, such as its prompt, its case, the model or the
// SDK's schema, and then only what changed is paid for. A change to a grader never is.
//
// A refused or cut-off answer is saved like any other, since asking until one comes out well would hide
// how often they don't.
//
// *Rejected: naming each run and grading it again by name, because a change to one prompt of several
// would then pay for them all.*

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import type Anthropic from '@anthropic-ai/sdk';

type Request = Anthropic.Beta.MessageCreateParamsNonStreaming;

export type Answer = {
  askedAt: string;
  seconds: number;
  request: Request;
  message: Anthropic.Beta.BetaMessage;
};

/**
 * In the `.git` folder that every worktree of this clone shares, so that none pays for an answer that
 * another has.
 */
export function sharedAnswersDirectory(): string {
  const gitDirectory = execFileSync(
    'git',
    ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    { encoding: 'utf8' },
  ).trim();
  return join(gitDirectory, 'claude-eval-answers');
}

/** No answer is saved for a request, and this run may not pay for one. */
export class NotSavedError extends Error {
  override name = 'NotSavedError';
}

/**
 * Claude, answering from `directory` where it can. Otherwise it asks `claude` and saves the answer, or
 * throws a `NotSavedError` without one. `run` tells apart the answers to one request asked several times.
 */
export function withSavedAnswers(
  claude: ClaudeMessages | undefined,
  {
    directory,
    run,
    onanswer,
  }: { directory: string; run: number; onanswer: (answer: Answer, isNew: boolean) => void },
): ClaudeMessages {
  return {
    async create(request) {
      const hash = createHash('sha256').update(JSON.stringify(request)).digest('hex').slice(0, 32);
      const file = join(directory, `${hash}-${run}.json`);
      if (existsSync(file)) {
        const saved: Answer = JSON.parse(readFileSync(file, 'utf8'));
        onanswer(saved, false);
        return saved.message;
      }
      if (claude === undefined) throw new NotSavedError();

      const askedAt = new Date();
      const message = await claude.create(request);
      const seconds = (Date.now() - askedAt.getTime()) / 1000;
      const answer = { askedAt: askedAt.toISOString(), seconds, request, message };
      mkdirSync(directory, { recursive: true });
      // Renamed into place, since another worktree may be reading.
      const unfinished = `${file}.${process.pid}`;
      writeFileSync(unfinished, JSON.stringify(answer, null, 2));
      renameSync(unfinished, file);
      onanswer(answer, true);
      return message;
    },
  };
}
