import { describe, expect, test } from 'vitest';

describe('fetch', () => {
  test('rejects when no mock is installed', async () => {
    await expect(fetch('https://en.wiktionary.org/')).rejects.toThrow(
      'fetch(https://en.wiktionary.org/) was called without a mock',
    );
  });
});
