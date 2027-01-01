// The maqaf (U+05BE), paseq (U+05C0), sof pasuq (U+05C3) and nun hafukha (U+05C6) are
// punctuation and stay.
export const POINTS_AND_CANTILLATION = /[֑-ׇֽֿׁׂׅׄ]/g;

// Without the global flag, whose `lastIndex` would carry over from one `test` to the next.
export const POINT_OR_CANTILLATION = new RegExp(POINTS_AND_CANTILLATION.source);

export function hasNiqqud(text: string): boolean {
  return POINT_OR_CANTILLATION.test(text);
}

// Typed Hebrew uses ASCII quotes and the apostrophe for geresh and gershayim as often as the
// real characters, so a key folds them together: ג'ירפה and ג׳ירפה are the same word.
export const GERESH_STAND_INS = /['’]/g;
export const GERSHAYIM_STAND_INS = /"/g;

// Invisible, and never part of a word: Wiktionary wraps some forms in embeddings and isolates
// (U+202A–U+202E, U+2066–U+2069), and text copied from a web page can carry the marks U+200E,
// U+200F and U+061C. An override, U+202E, would even show a word's letters reversed in Anki.
const DIRECTION_CONTROLS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

export function withoutDirectionControls(text: string): string {
  return text.replace(DIRECTION_CONTROLS, '');
}
