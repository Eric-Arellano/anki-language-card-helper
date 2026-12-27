// Whether Claude can be asked, as the add-on says, and the learner's key. Claude's own requests go
// through `ai/ask.ts`.
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { getJson, postJsonForReply, sendDelete } from '#lib/api/http.ts';

// What came of asking Anthropic about a key, as `claude_key.py` in the add-on names it. `unclear` is
// an answer that says nothing of the key, such as Anthropic being overloaded.
export type KeyCheck = 'accepted' | KeyCheckFailure;
type KeyCheckFailure = 'refused' | 'unreachable' | 'unclear';

export type KeyNotSaved = 'notAKey' | KeyCheckFailure;
export type SaveKeyResult = { kind: 'saved'; replacedAnother: boolean } | { kind: KeyNotSaved };

/** Whether Claude can be asked, as the page opens. `load`'s `fetch` is the one SvelteKit wants. */
export function fetchClaudeAccess(fetch: typeof globalThis.fetch): Promise<ClaudeAccess> {
  return getJson('/api/claude/access', fetch);
}

/** Asks Anthropic about the saved key, which costs nothing, or answers `null` without one. */
export function checkSavedKey(): Promise<KeyCheck | null> {
  return getJson('/api/claude/key');
}

/** Saves the key once Anthropic accepts it. Otherwise, any key saved before stays. */
export function saveKey(key: string): Promise<SaveKeyResult> {
  return postJsonForReply('/api/claude/key', { key });
}

export function removeKey(): Promise<void> {
  return sendDelete('/api/claude/key');
}

/**
 * Calls `onchange` each time the learner sets or removes the key in Anki, which `window.py` in the
 * add-on tells the page of, until the function this returns is called.
 */
export function watchClaudeAccess(onchange: (access: ClaudeAccess) => void): () => void {
  function listener(event: Event) {
    onchange((event as CustomEvent<ClaudeAccess>).detail);
  }
  addEventListener('claudeaccess', listener);
  return () => removeEventListener('claudeaccess', listener);
}
