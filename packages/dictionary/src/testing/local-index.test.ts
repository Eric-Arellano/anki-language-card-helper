import { toDefectiveKey } from '@anki-hebrew/hebrew/normalize.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { EntryQuery } from '../entries.ts';
import { buildFixtureIndex } from './dictionary-index.ts';
import { localIndex } from './local-index.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function kelevQuery(): EntryQuery {
  return { lookupKeys: ['כלב'] };
}

describe('localIndex', () => {
  test('answers with each row filed under the key, joined to its entry', async () => {
    const kelevRow = {
      key: 'כלב',
      defective_key: 'כלב',
      is_title: 1,
      id: expect.any(Number),
      word: 'כלב',
      pos: 'noun',
      pointed: 'כֶּלֶב',
      is_lemma: 1,
      facts: expect.any(String),
    };
    // כַּלְבָּה is filed under כלב too, as the masculine it names.
    const kalbaRow = {
      ...kelevRow,
      is_title: 0,
      word: 'כלבה',
      pointed: 'כַּלְבָּה',
    };
    expect(await localIndex(index)(kelevQuery())).toEqual({
      rows: [kelevRow, kalbaRow],
    });
  });

  test('answers for several keys at once, in the dictionary’s order', async () => {
    const { rows } = await localIndex(index)({ lookupKeys: ['כלב', 'חתול'] });
    expect(rows.map(({ key, word }) => [key, word])).toEqual([
      ['כלב', 'כלב'],
      ['חתול', 'חתול'],
      ['כלב', 'כלבה'],
      ['חתול', 'חתולה'],
    ]);
  });

  test('answers by the defective key, once for each key that files an entry', async () => {
    const { rows } = await localIndex(index)({
      defectiveKeys: [toDefectiveKey('שולחן')],
    });
    expect(rows.map(({ key, word }) => [key, word])).toEqual([
      ['שולחן', 'שולחן'],
      ['שלחן', 'שולחן'],
      ['שלחן', 'שלחן'],
    ]);
  });

  test('answers with no rows for a key nothing is filed under', async () => {
    expect((await localIndex(index)({ lookupKeys: ['זזזז'] })).rows).toEqual([]);
  });
});
