// Whether Claude can be asked, as the add-on says. Claude's own requests go through `ai/ask.ts`.
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { getJson } from '#lib/api/http.ts';

/** Whether Claude can be asked, as the page opens. `load`'s `fetch` is the one SvelteKit wants. */
export function fetchClaudeAccess(fetch: typeof globalThis.fetch): Promise<ClaudeAccess> {
  return getJson('/api/claude/access', fetch);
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
