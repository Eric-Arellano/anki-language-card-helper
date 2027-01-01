import entries from '@anki-hebrew/tests/fixtures/dictionary/entries.json' with { type: 'json' };
import { expect, test } from 'vitest';
import { lookUpRealEntries } from './look-up-real-entries.ts';

test('entries.json holds what the lookup answers', async () => {
  expect(await lookUpRealEntries(), 'Run `pnpm entries:update`.').toEqual(entries);
});
