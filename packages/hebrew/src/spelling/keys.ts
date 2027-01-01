import {
  GERESH_STAND_INS,
  GERSHAYIM_STAND_INS,
  POINTS_AND_CANTILLATION,
  withoutDirectionControls,
} from './marks.ts';

/** The form two spellings of a word share when they differ only in points or punctuation. */
export function toComparisonKey(text: string): string {
  return withoutDirectionControls(text)
    .normalize('NFC')
    .replaceAll('&nbsp;', ' ')
    .replace(POINTS_AND_CANTILLATION, '')
    .replace(GERESH_STAND_INS, '׳')
    .replace(GERSHAYIM_STAND_INS, '״')
    .replace(/\s+/g, ' ')
    .trim();
}

// The dictionary index stores this key and `toDefectiveKey`'s, so a change to either that changes
// any key means bumping `INDEX_SCHEMA_VERSION` in `packages/dictionary/src/build.ts`.
/** The key the dictionary index files `text` under: `שְׁנַת־` and `שנת` share one. */
export function toLookupKey(text: string): string {
  return (
    toComparisonKey(text)
      // Inside a compound, Wiktionary writes a maqaf or a space, and people type a hyphen too:
      // `בֵּית־קָפֶה`, `בית קפה`, `בית-קפה`.
      .replace(/[\s־-]+/g, ' ')
      // A construct form or a prefix ends in a maqaf, which no one types, and which Wiktionary may
      // put a space before: `שְׁנַת־`, `לְ־`, `מחשבי לוח ־`.
      .trim()
  );
}

/**
 * `text`'s lookup key without the ו and י inside each word, the letters ktiv male adds and ktiv
 * haser leaves out: `שולחן`, `שלחן` and `שֻׁלְחָן` share one. A word's first and last letters stay,
 * since there they are consonants more often than not: `ילד`, `שלי`.
 */
export function toDefectiveKey(text: string): string {
  return toLookupKey(text).replace(/(?<=\S)[וי]+(?=\S)/g, '');
}

/**
 * Whether pointed `pointed` spells unpointed `unpointed`, in ktiv male or ktiv haser. Only a
 * warning can rest on it: some correct pairs fail, like `קראטה` and `קָרָטֶה`.
 */
export function spellsWord(pointed: string, unpointed: string): boolean {
  return toDefectiveKey(pointed) === toDefectiveKey(unpointed);
}
