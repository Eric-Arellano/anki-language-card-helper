// The words a spelling without niqqud could be read as, by the dictionary entries it spells.

import {
  hasConsonantalYodOrVav,
  hasUnwrittenVav,
  hasUnwrittenYod,
  isSameReading,
  toDefectiveKey,
  toLookupKey,
} from '@anki-hebrew/hebrew/normalize.ts';
import type { DictionaryCandidate, DictionaryLookup } from './types.ts';

/** A verb read as its form for “he” has that form's `tense`. An infinitive has none. */
export type SpelledReading = { pointed: string; tense?: 'past' | 'present' };

// A lemma the lookup reached through one of its forms isn't a reading of this spelling: `כלב`
// finds `כַּלְבָּה` through its masculine. A verb's infinitive is, since the deck files a verb under
// it, and its entry is titled with the past: `לפנות` is `לִפְנוֹת`, "to turn", or `לְפַנּוֹת`, "to
// clear". Only by the source's own unpointed infinitive, as stripping the pointed one misspells
// some (`source-forms.ts`). So is another spelling of the same word: `פרה` is `פָּרָה`, "cow", or
// `פֶּרֶה`, the biblical spelling of `פֶּרֶא`, "wild ass". But not one that only leaves out the
// title's ו or י, like `ספר` for `סִפֵּר`: Hebrew without niqqud spells that word `סיפר`.
//
// Of a verb's other forms, only the present for “he” is a reading: `אוכל` is `אֹכֶל`, “food”, or
// `אוֹכֵל`, “eats”. The source gives it only pointed, so one that ktiv male spells with another letter
// is left out: `מְדֻבָּר` is `מדובר`, not `מדבר`.
export function readingSpelledAs(
  candidate: DictionaryCandidate,
  key: string,
): SpelledReading | undefined {
  const lemma = lemmaSpelledAs(candidate, key);
  if (candidate.partOfSpeech !== 'verb') {
    return lemma === undefined ? undefined : { pointed: lemma };
  }
  if (lemma !== undefined) return { pointed: lemma, tense: 'past' };
  const infinitive = candidate.verb.infinitives.find(
    ({ unpointed }) => unpointed !== undefined && toLookupKey(unpointed) === key,
  );
  if (infinitive !== undefined) return { pointed: infinitive.pointed };
  const present = candidate.verb.presents.find(
    (each) => toLookupKey(each) === key && !lacksKtivMaleLetter(each),
  );
  return present === undefined ? undefined : { pointed: present, tense: 'present' };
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

function lacksKtivMaleLetter(present: string): boolean {
  return hasUnwrittenVav(present) || hasUnwrittenYod(present) || hasConsonantalYodOrVav(present);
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
