import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { Problem } from '#lib/problem.ts';
import { afterFailure } from './ask.ts';

/** Where one request to Claude stands. */
export type Asking =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'answered'; message: string }
  | ({ kind: 'failed' } & Problem);

/** One request to Claude at a time, as a `ClaudeButton` shows it. */
export function createAsking({ onclaudeoff }: { onclaudeoff: (access: ClaudeAccess) => void }) {
  let current: Asking = $state.raw({ kind: 'idle' });

  return {
    get current(): Asking {
      return current;
    },

    /**
     * Runs `request`, which asks Claude, uses the answer, and returns what to tell the learner about
     * it, if anything. Does nothing while an earlier request runs, since each one costs money.
     */
    async run(request: () => Promise<string | undefined>): Promise<void> {
      if (current.kind === 'asking') return;
      current = { kind: 'asking' };
      try {
        const message = await request();
        current = message === undefined ? { kind: 'idle' } : { kind: 'answered', message };
      } catch (error) {
        const { failed, access } = afterFailure(error);
        current = failed;
        if (access !== undefined) onclaudeoff(access);
      }
    },
  };
}
