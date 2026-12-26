import { describe, expect, test } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { handleError } from './hooks.client.ts';

describe('handleError', () => {
  test('calls what stopped the page from loading a bug, with the details', () => {
    const error = new AddonError({ details: '/api/claude/access answered 500: OSError' }, 500);
    const described = handleError({ kind: 'unknown', error } as Parameters<typeof handleError>[0]);
    expect(described).toEqual({
      message: APP_BUG_MESSAGE,
      details: 'AddonError: /api/claude/access answered 500: OSError',
    });
  });
});
