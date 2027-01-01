// The one question a lookup asks the index, and what it makes of the answer. The index answers
// with its rows as SQLite holds them, so the add-on answers in Python, with `dictionary.py`, and
// knows nothing of what they mean.

import type { EntryFacts } from './source.ts';

// The entries filed under any of these keys, as `toLookupKey` and `toDefectiveKey` build them.
export type EntryQuery = { lookupKeys: string[] } | { defectiveKeys: string[] };

// The `keys` column a key is filed under, lookup key or defective key.
export type KeyColumn = 'key' | 'defective_key';

// A row of the index's `keys` table the query matched, joined to the entry it files. An entry
// filed under several of the keys asked for comes once for each.
export type IndexRow = {
  key: string;
  defective_key: string;
  is_title: number;
  id: number;
  word: string;
  pos: string;
  pointed: string | null;
  is_lemma: number;
  // `EntryFacts` as JSON.
  facts: string;
};

export type IndexReply = { rows: IndexRow[] };

export type QueryEntries = (query: EntryQuery) => Promise<IndexReply>;

export type IndexedEntry = {
  id: number;
  word: string;
  pos: string;
  pointed: string | null;
  isLemma: boolean;
  facts: EntryFacts;
};

function toIndexedEntry(row: IndexRow): IndexedEntry {
  return {
    id: row.id,
    word: row.word,
    pos: row.pos,
    pointed: row.pointed,
    isLemma: row.is_lemma === 1,
    facts: JSON.parse(row.facts) as EntryFacts,
  };
}

/** Each entry `rows` hold once, in the order of its first row. */
export function uniqueEntries(rows: readonly IndexRow[]): IndexedEntry[] {
  return rows
    .filter((row, index) => rows.findIndex((other) => other.id === row.id) === index)
    .map(toIndexedEntry);
}

/** The entries filed under `key`, those it is the title of first, then in the dictionary's order. */
export function entriesWithKey(
  rows: readonly IndexRow[],
  column: KeyColumn,
  key: string,
): IndexedEntry[] {
  const filed = rows.filter((row) => row[column] === key);
  const titled = new Set(filed.filter((row) => row.is_title === 1).map((row) => row.id));
  return uniqueEntries(filed).toSorted(
    (a, b) => Number(titled.has(b.id)) - Number(titled.has(a.id)) || a.id - b.id,
  );
}

/** The entries whose title's lookup key is `titleKey`, in the dictionary's order. */
export function entriesTitled(rows: readonly IndexRow[], titleKey: string): IndexedEntry[] {
  return uniqueEntries(rows.filter((row) => row.key === titleKey && row.is_title === 1)).toSorted(
    (a, b) => a.id - b.id,
  );
}

/** The rows for `keys`, asked for together, or none without asking when there are no keys. */
export async function rowsFiledUnder(
  queryEntries: QueryEntries,
  column: KeyColumn,
  keys: readonly string[],
): Promise<IndexRow[]> {
  const uniqueKeys = [...new Set(keys.filter((key) => key !== ''))];
  if (uniqueKeys.length === 0) return [];
  const { rows } = await queryEntries(
    column === 'key' ? { lookupKeys: uniqueKeys } : { defectiveKeys: uniqueKeys },
  );
  return rows;
}
