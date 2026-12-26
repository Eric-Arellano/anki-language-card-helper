// @vitest-environment jsdom

import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { render } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { CLAUDE_PAGE_URL } from '#lib/site.ts';
import ClaudeStatus from './ClaudeStatus.svelte';

function statusOf(access: ClaudeAccess): string {
  const { container } = render(ClaudeStatus, { access });
  return container.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

// `page.test.ts` covers what turns Claude off in the middle of a word.
describe('ClaudeStatus', () => {
  test('says nothing while Claude is on', () => {
    expect(statusOf({ kind: 'ready' })).toBe('');
  });

  test('offers Claude and links to how to set it up', () => {
    const { container } = render(ClaudeStatus, { access: { kind: 'noKey' } });
    expect(container.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Claude is off. Claude could suggest hints and check each word, for ~$0.02 a click. See how to set up Claude.',
    );
    expect(container.querySelector('a')?.href).toBe(CLAUDE_PAGE_URL);
  });

  test('says where a refused key is replaced inside Anki', () => {
    vi.stubGlobal('qt', {});
    expect(statusOf({ kind: 'keyRefused' })).toBe(
      "Claude is off because Anthropic refused the key this app uses. Adding and saving still work. To use another key, choose “Set up Claude for Hebrew card helper” in Anki's Tools menu.",
    );
  });
});
