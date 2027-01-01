import { toDefectiveKey, toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { hasNiqqud } from '@anki-hebrew/hebrew/spelling/marks.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { toDictionaryEntries } from './dictionary-entry.ts';
import {
  entriesTitled,
  entriesWithKey,
  type IndexedEntry,
  type IndexRow,
  type QueryEntries,
  rowsFiledUnder,
} from './entries.ts';
import type { DictionaryLookup } from './types.ts';

// Following form-of and alt-of targets this deep finds every lemma in the dictionary; a cycle in
// the data must not loop.
const MAX_TARGET_DEPTH = 3;

// A form shared by many words, like a common possessive, shouldn't list them all.
const MAX_ENTRIES = 12;

/**
 * The lemmas `word` may be: those with a spelling whose key is `word`'s, following a plural or
 * another form to its lemma; else, labelled possible, those whose defective key is `word`'s.
 */
export async function lookUp(word: string, queryEntries: QueryEntries): Promise<DictionaryLookup> {
  const key = toLookupKey(word);
  if (key === '') {
    return { match: 'exact', entries: [], titleHasEntry: false };
  }
  const { rows } = await queryEntries({ lookupKeys: [key] });
  const titleHasEntry = entriesTitled(rows, key).length > 0;

  const exact = await lemmasOf(queryEntries, entriesWithKey(rows, 'key', key));
  if (exact.length > 0) {
    return {
      titleHasEntry,
      match: 'exact',
      entries: await toDictionaryEntries(queryEntries, exact.slice(0, MAX_ENTRIES)),
    };
  }
  const defectiveKey = toDefectiveKey(word);
  const defectiveRows = await rowsFiledUnder(queryEntries, 'defective_key', [defectiveKey]);
  const possible = await lemmasOf(
    queryEntries,
    entriesWithKey(defectiveRows, 'defective_key', defectiveKey),
  );
  return {
    titleHasEntry,
    match: 'possible',
    entries: await toDictionaryEntries(queryEntries, possible.slice(0, MAX_ENTRIES)),
  };
}

// The entries that are lemmas, then the lemmas their form-of and alt-of targets lead to, so that
// `בית`'s own homographs come before what its abbreviations stand for. Each depth asks the index
// once, for every target at that depth.
async function lemmasOf(
  queryEntries: QueryEntries,
  entries: readonly IndexedEntry[],
  depth = 0,
): Promise<IndexedEntry[]> {
  const targetRows =
    depth < MAX_TARGET_DEPTH
      ? await rowsFiledUnder(queryEntries, 'key', entries.flatMap(targetsOf).map(toLookupKey))
      : [];
  const targets = entries.flatMap((entry) =>
    targetsOf(entry).flatMap((target) => entriesForTarget(targetRows, target)),
  );
  const lemmas = [
    ...entries.filter((entry) => entry.isLemma),
    ...(targets.length > 0 ? await lemmasOf(queryEntries, targets, depth + 1) : []),
  ];
  return lemmas.filter(
    (lemma, index) => lemmas.findIndex((other) => other.id === lemma.id) === index,
  );
}

function targetsOf(entry: IndexedEntry): string[] {
  return [...entry.facts.formOf, ...entry.facts.altOf];
}

// An alt-of target is a ktiv male title. A form-of target may be pointed, which tells `עִיר`
// (city) from `עַיִר` (donkey foal), both titled `עיר`; a bare one leaves every entry so titled.
function entriesForTarget(rows: readonly IndexRow[], target: string): IndexedEntry[] {
  const titled = entriesTitled(rows, toLookupKey(target));
  if (!hasNiqqud(target)) return titled;
  const pointedAlike = titled.filter(
    (entry) => entry.pointed !== null && isSamePointedText(entry.pointed, target),
  );
  return pointedAlike.length > 0 ? pointedAlike : titled;
}
