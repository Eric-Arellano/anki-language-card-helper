// Claude's check of the note in the save bar: when to ask, when an answer still holds, and when to
// give up on one. Each check costs money, so these rules decide what gets billed.
// *Rejected: a component that owns the check, because the save bar's buttons and shortcut also wait
// for its answer.*

import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { Problem } from '#lib/problem.ts';
import { afterFailure, askForNoteCheck } from './ask.ts';
import type { Finding } from './check.ts';
import type { CheckRequest } from './note-text.ts';

export type Checking =
  | { kind: 'checking' }
  | { kind: 'checked'; findings: Finding[] }
  | ({ kind: 'failed' } & Problem);

/** The check of whatever `note` returns when asked, or of nothing while it returns `undefined`. */
export function createNoteCheck({
  note,
  onclaudeoff,
}: {
  note: () => CheckRequest | undefined;
  onclaudeoff: (access: ClaudeAccess) => void;
}) {
  // The last note Claude was asked about, serialized, and its answer.
  let last: { asked: string; checking: Checking } | undefined = $state.raw();
  let controller: AbortController | undefined;

  return {
    /** Claude's last answer, if it was asked. */
    get checking(): Checking | undefined {
      return last?.checking;
    },

    /** Whether the note changed after Claude was asked about it, so its answer may no longer hold. */
    get outdated(): boolean {
      const current = note();
      return last !== undefined && current !== undefined && last.asked !== JSON.stringify(current);
    },

    /** Asks about the note, unless Claude is answering about the same one, or already has. */
    async ask(): Promise<void> {
      const request = note();
      if (request === undefined) return;
      const asked = JSON.stringify(request);
      if (last?.asked === asked && last.checking.kind !== 'failed') return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      last = { asked, checking: { kind: 'checking' } };
      try {
        const { findings } = await askForNoteCheck(request, signal);
        if (!signal.aborted) last = { asked, checking: { kind: 'checked', findings } };
      } catch (error) {
        if (signal.aborted) return;
        const { failed, access } = afterFailure(error);
        last = { asked, checking: failed };
        if (access !== undefined) onclaudeoff(access);
      }
    },

    /** Stops a check still running. An answer already in stays. */
    abandon(): void {
      if (last?.checking.kind !== 'checking') return;
      controller?.abort();
      last = undefined;
    },
  };
}
