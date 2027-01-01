// The words a spelling without niqqud could be read as, by the dictionary entries it spells.

import { toDefectiveKey, toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import {
  hasConsonantalYodOrVav,
  hasUnwrittenVav,
  hasUnwrittenYod,
} from '@anki-hebrew/hebrew/spelling/ktiv-male.ts';
import { isSameReading } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import type { DictionaryCandidate, DictionaryLookup } from './types.ts';

/** `form` is which of a verb's forms the spelling is: “he” or “she”. An infinitive has none. */
export type SpelledReading = {
  pointed: string;
  form?: 'past for he' | 'present for he' | 'past for she';
};

// A lemma the lookup reached through one of its forms isn't a reading of this spelling: `כלב`
// finds `כַּלְבָּה` through its masculine. A verb's infinitive is, since the deck files a verb under
// it, and its entry is titled with the past: `לפנות` is `לִפְנוֹת`, "to turn", or `לְפַנּוֹת`, "to
// clear". Only by the source's own unpointed infinitive, as stripping the pointed one misspells
// some (`source-forms.ts`). So is another spelling of the same word: `פרה` is `פָּרָה`, "cow", or
// `פֶּרֶה`, the biblical spelling of `פֶּרֶא`, "wild ass". But not one that only leaves out the
// title's ו or י, like `ספר` for `סִפֵּר`: Hebrew without niqqud spells that word `סיפר`.
//
// Of a verb's other forms, only two are readings: the present for “he”, as `אוכל` is `אֹכֶל`, “food”,
// or `אוֹכֵל`, “eats”, and the past for “she”, as `שאלה` is `שְׁאֵלָה`, “question”, or `שָׁאֲלָה`, “she
// asked”. Each is read from its pointed spelling, so one that ktiv male spells with another letter is
// left out: `מְדֻבָּר` is `מדובר`, not `מדבר`.
// *Rejected: every form of a verb, because most of what that adds is a form nobody would read there,
// like `רכבת`, “train”, as “you rode”.*
export function readingSpelledAs(
  candidate: DictionaryCandidate,
  key: string,
): SpelledReading | undefined {
  const lemma = lemmaSpelledAs(candidate, key);
  if (candidate.partOfSpeech !== 'verb') {
    return lemma === undefined ? undefined : { pointed: lemma };
  }
  if (lemma !== undefined) return { pointed: lemma, form: 'past for he' };
  const infinitive = candidate.verb.infinitives.find(
    ({ unpointed }) => unpointed !== undefined && toLookupKey(unpointed) === key,
  );
  if (infinitive !== undefined) return { pointed: infinitive.pointed };
  const present = candidate.verb.presents.find(
    (each) => toLookupKey(each) === key && !lacksKtivMaleLetter(each),
  );
  if (present !== undefined) return { pointed: present, form: 'present for he' };
  const femininePast = candidate.verb.femininePasts.find(
    (each) =>
      toLookupKey(each) === key && !lacksKtivMaleLetter(each) && !lacksTitleLetter(each, candidate),
  );
  return femininePast === undefined ? undefined : { pointed: femininePast, form: 'past for she' };
}

// The entry's own word, which for a verb is its past.
function lemmaSpelledAs(candidate: DictionaryCandidate, key: string): string | undefined {
  if (candidate.pointed !== undefined && toLookupKey(candidate.title) === key) {
    return candidate.pointed;
  }
  return candidate.alternatives.find(
    (spelling) =>
      toLookupKey(spelling) === key && toDefectiveKey(key) !== toDefectiveKey(candidate.title),
  );
}

function lacksKtivMaleLetter(pointed: string): boolean {
  return hasUnwrittenVav(pointed) || hasUnwrittenYod(pointed) || hasConsonantalYodOrVav(pointed);
}

// The past for “she” keeps the title's letters up to its last, which can change: `פנה` is `פָּנְתָה`.
// So a title with a letter that the pointed form lacks is ktiv male, and so is the form without
// niqqud: `בִּהֲלָה`, of `ביהל`, is `ביהלה`, not `בהלה`.
function lacksTitleLetter(femininePast: string, { title }: DictionaryCandidate): boolean {
  return !toLookupKey(femininePast).startsWith(toLookupKey(title).slice(0, -1));
}

/**
 * Each way `spelling` is read aloud in `lookup`, pointed as the first entry read that way points
 * it. None unless the lookup matched exactly.
 */
export function spellingReadings(lookup: DictionaryLookup, spelling: string): string[] {
  if (lookup.match !== 'exact') return [];
  const key = toLookupKey(spelling);
  const spelled = lookup.candidates.flatMap(
    (candidate) => readingSpelledAs(candidate, key)?.pointed ?? [],
  );
  return spelled.filter(
    (reading, index) => spelled.findIndex((other) => isSameReading(other, reading)) === index,
  );
}
