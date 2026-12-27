// @vitest-environment jsdom

import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import ClaudeStatus from './ClaudeStatus.svelte';

function statusOf(access: ClaudeAccess, onsettings?: () => void): string {
  const { container } = render(ClaudeStatus, { access, onsettings });
  return container.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

// `page.test.ts` covers what turns Claude off in the middle of a word.
describe('ClaudeStatus', () => {
  test('says nothing while Claude is on', () => {
    expect(statusOf({ kind: 'ready' })).toBe('');
  });

  test.each<[string, ClaudeAccess, string]>([
    [
      'offers Claude without a key',
      { kind: 'noKey' },
      'Claude is off. Claude could suggest hints and check each word, for ~$0.02 a click. Set up Claude in Settings.',
    ],
    [
      'says where a refused key is replaced',
      { kind: 'keyRefused' },
      'Claude is off because Anthropic refused your Claude key. Adding and saving still work. To use another key, open Settings.',
    ],
  ])('%s, and opens Settings', async (_, access, status) => {
    const onsettings = vi.fn();
    expect(statusOf(access, onsettings)).toBe(status);
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(onsettings).toHaveBeenCalledOnce();
  });
});
