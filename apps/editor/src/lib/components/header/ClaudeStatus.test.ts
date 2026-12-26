// @vitest-environment jsdom

import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { render } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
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

  test.each<[string, ClaudeAccess, string]>([
    [
      'a key is set',
      { kind: 'noKey' },
      "Claude is off. For hints and a check of each word, at ~$0.02 a click, choose “Set up Claude for Hebrew card helper” in Anki's Tools menu.",
    ],
    [
      'a refused key is replaced',
      { kind: 'keyRefused' },
      "Claude is off because Anthropic refused the key this app uses. Adding and saving still work. To use another key, choose “Set up Claude for Hebrew card helper” in Anki's Tools menu.",
    ],
  ])('says where %s', (_, access, status) => {
    expect(statusOf(access)).toBe(status);
  });
});
