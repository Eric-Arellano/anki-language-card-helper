// Stands in for the add-on's `dictionary.py` in tests that look words up. `test_dictionary.py` in the
// add-on checks that both give the same answers.

import { DatabaseSync } from 'node:sqlite';
import type { IndexRow, KeyColumn, QueryEntries } from '../entries.ts';
import type { DictionaryPaths } from '../paths.ts';

const SQL_BY_COLUMN: Record<KeyColumn, string> = {
  key: selectRowsSql('keys.key'),
  defective_key: selectRowsSql('keys.defective_key'),
};

function selectRowsSql(column: string): string {
  return `SELECT keys.key, keys.defective_key, keys.is_title, entries.*
    FROM keys JOIN entries ON entries.id = keys.entry_id
    WHERE ${column} IN (SELECT value FROM json_each(?))
    ORDER BY entries.id, keys.rowid`;
}

/** The index at `paths`, opened for each query. */
export function localIndex({ index }: Pick<DictionaryPaths, 'index'>): QueryEntries {
  return async (query) => {
    const [column, keys]: [KeyColumn, string[]] =
      'lookupKeys' in query ? ['key', query.lookupKeys] : ['defective_key', query.defectiveKeys];
    const db = new DatabaseSync(index, { readOnly: true });
    try {
      const rows = db.prepare(SQL_BY_COLUMN[column]).all(JSON.stringify(keys));
      return { rows: rows as IndexRow[] };
    } finally {
      db.close();
    }
  };
}
