// A holam or a dagesh alone makes a ו a vowel, and in NFC a letter's vowel comes straight after it.
const CONSONANTAL_YOD_OR_VAV = /(?<=[א-ת][\u0591-\u05C7]*)[יו][\u05B0-\u05B8]/;

/** Whether pointed `text` has a י or ו inside a word that ktiv male doubles: `לְצַיֵּר` is `לצייר`. */
export function hasConsonantalYodOrVav(text: string): boolean {
  return CONSONANTAL_YOD_OR_VAV.test(text.normalize('NFC'));
}

// A hiriq before a doubled letter, and the tsere a nif'al takes before a guttural. In NFC a letter's
// dagesh comes after its vowel. The few words that keep such a hiriq unwritten, like `מִכָּאן`, are
// not verb forms, which is all this is asked about.
const UNWRITTEN_YOD = /\u05B4[א-טכ-ת][\u05B0-\u05BB]*\u05BC|^לְהֵ[אהחער]/;

/**
 * Whether the pointed infinitive, present or past `text` has a vowel that ktiv male writes with a י its
 * pointed spelling lacks: `לְהִשָּׁאֵר` is `להישאר`, and `לְהֵעָלֵם` is `להיעלם`.
 */
export function hasUnwrittenYod(text: string): boolean {
  return UNWRITTEN_YOD.test(text.normalize('NFC'));
}

// A qubuts, or a holam on a letter other than ו. In NFC a letter's vowel comes straight after it. The
// few words that keep such a holam unwritten, like `לֹא`, are not presents or pasts, which is all
// this is asked about.
const UNWRITTEN_VAV = /\u05BB|[א-הז-ת][\u05B9\u05BA]/;

/**
 * Whether the pointed present or past `text` has a vowel that ktiv male writes with a ו its pointed
 * spelling lacks: `מְדֻבָּר` is `מדובר`, and `מְבֹרָךְ` is `מבורך`.
 */
export function hasUnwrittenVav(text: string): boolean {
  return UNWRITTEN_VAV.test(text.normalize('NFC'));
}
