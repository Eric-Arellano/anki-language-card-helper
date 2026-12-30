// @vitest-environment jsdom

import type { ClaudeAccess, ClaudeOff } from '@anki-hebrew/claude/client.ts';
import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import ClaudeStatus from './ClaudeStatus.svelte';

function shownText(element: Element): string {
  return element.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

function statusOf(access: ClaudeAccess, onsettings?: () => void): string {
  return shownText(render(ClaudeStatus, { access, onsettings }).container);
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
      'Claude is off. Claude could suggest examples and check each word, for ~$0.02 a click. Set up Claude in Settings.',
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

  test.each<[string, ClaudeOff, string, { name: string; href: string }]>([
    [
      'the balance is spent',
      { kind: 'noCredit' },
      'Claude is off because the Anthropic account is out of credit. Adding and saving still work. Add credit, then click “Turn on Claude”.',
      { name: 'Add credit', href: 'https://platform.claude.com/settings/billing' },
    ],
    [
      'the account reaches the limit it set',
      { kind: 'spendLimit', limit: 'own' },
      'Claude is off because the Anthropic account reached its spend limit. Adding and saving still work. Raise the limit, then click “Turn on Claude”.',
      { name: 'Raise the limit', href: 'https://platform.claude.com/settings/spend-limits' },
    ],
  ])('says where to fix it once %s, and turns Claude on', async (_, access, status, link) => {
    const onturnon = vi.fn();
    render(ClaudeStatus, { access, onturnon });
    expect(shownText(screen.getByText(/Claude is off/))).toBe(status);
    expect(screen.getByRole('link', { name: link.name }).getAttribute('href')).toBe(link.href);
    await fireEvent.click(screen.getByRole('button', { name: 'Turn on Claude' }));
    expect(onturnon).toHaveBeenCalledOnce();
  });

  // The whole text, so there is no button to turn Claude on.
  test.each<[string, ClaudeOff, string]>([
    [
      'the cap of its tier',
      { kind: 'spendLimit', limit: 'tier' },
      "Claude is off because the Anthropic account used up this month's allowance. Adding and saving still work, and Claude is back next month.",
    ],
    [
      'the limit in its contract',
      { kind: 'spendLimit', limit: 'contract' },
      'Claude is off because the Anthropic account reached the spend limit in its contract. Adding and saving still work.',
    ],
  ])('offers nothing to click after %s, which the learner can’t raise', (_, access, status) => {
    expect(statusOf(access)).toBe(status);
  });
});
