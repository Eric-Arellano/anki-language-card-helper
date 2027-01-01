// Converts what Wiktionary writes into the values the editor's inputs take. Anything without a
// sure counterpart converts to nothing, so the input stays blank rather than guessed.

import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import {
  GOVERNED_PREPOSITIONS,
  type GovernedPreposition,
} from '@anki-hebrew/hebrew/preposition.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import type { DictionaryNoun } from './types.ts';

export function partOfSpeechOf(wiktionaryPartOfSpeech: string): PartOfSpeech {
  switch (wiktionaryPartOfSpeech) {
    case 'noun':
    case 'verb':
      return wiktionaryPartOfSpeech;
    case 'adj':
      return 'adjective';
    case 'adv':
      return 'adverb';
    case 'prep':
      return 'preposition';
    case 'phrase':
    case 'proverb':
    case 'prep_phrase':
    case 'adv_phrase':
    // `תודה` and `בבקשה` are things you say, and don't inflect.
    case 'intj':
      return 'phrase';
    default:
      return 'other';
  }
}

// Gender codes are `m` or `f`, with `-p` for a noun only ever plural (`מוניטין`), `-d` for one only
// dual (`משקפיים`) and `-s` for one only singular. A noun of both genders has a second code, or the
// rarer `mf`. Anything else (`p`, `?`, blank) is unknown.
const GENDER_CODE = /^([mf])(?:-([pds]))?$/;

/** The gender of a noun whose head template gives `codes`. */
export function nounGender(codes: readonly string[]): DictionaryNoun['gender'] {
  const parsed = codes
    .flatMap((code) => (code === 'mf' ? ['m', 'f'] : [code]))
    .map((code) => {
      const match = GENDER_CODE.exec(code);
      return match && { gender: match[1], pluralOnly: match[2] === 'p' || match[2] === 'd' };
    });
  if (parsed.length === 0 || parsed.some((code) => code === null)) return undefined;
  const genders = new Set(parsed.map((code) => code?.gender));
  const pluralOnly = new Set(parsed.map((code) => code?.pluralOnly));
  // Masculine in the singular and feminine only in the plural is too odd to enter as one.
  if (pluralOnly.size > 1) return undefined;
  return {
    gender: genders.size > 1 ? 'mf' : genders.has('f') ? 'f' : 'm',
    pluralOnly: pluralOnly.has(true),
  };
}

/**
 * The preposition a gloss's `[with לְ־ ‘for’]` names. Wiktionary spells one pointed or not, with
 * or without a maqaf, and a direct object as `אֵת` or `direct`.
 */
export function governedPreposition(text: string): GovernedPreposition | undefined {
  if (text === 'direct') return 'את';
  const key = toLookupKey(text);
  return GOVERNED_PREPOSITIONS.find((preposition) => preposition === key);
}
