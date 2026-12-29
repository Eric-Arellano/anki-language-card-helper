import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { Problem } from '#lib/problem.ts';
import { afterFailure } from './ask.ts';

/** Where one call to Claude stands. */
export type ClaudeCallStatus =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'answered'; message: string }
  | ({ kind: 'failed' } & Problem);

/** One call to Claude at a time, as a `ClaudeButton` shows it. */
export function createClaudeCall({ onclaudeoff }: { onclaudeoff: (access: ClaudeAccess) => void }) {
  let status: ClaudeCallStatus = $state.raw({ kind: 'idle' });

  return {
    get status(): ClaudeCallStatus {
      return status;
    },

    /**
     * Runs `request`, which asks Claude, uses the answer, and returns what to tell the learner about
     * it, if anything. Does nothing while an earlier request runs, since each one costs money.
     */
    async run(request: () => Promise<string | undefined>): Promise<void> {
      if (status.kind === 'asking') return;
      status = { kind: 'asking' };
      try {
        const message = await request();
        status = message === undefined ? { kind: 'idle' } : { kind: 'answered', message };
      } catch (error) {
        const { failed, access } = afterFailure(error);
        status = failed;
        if (access !== undefined) onclaudeoff(access);
      }
    },
  };
}
