// The other words a note's spelling could be read as without niqqud, which its Reading hint has to
// tell it apart from.

import { readingSpelledAs, type SpelledReading } from '@anki-hebrew/dictionary/readings.ts';
import { sharedSenses } from '@anki-hebrew/dictionary/senses.ts';
import type { DictionaryEntry, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { isSameReading } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { everydayMeanings } from '../meanings/rare-senses.ts';

/** `wordPointed` may be blank. `meanings` are the note's, in English. */
export type SpelledWord = {
  word: string;
  wordPointed: string;
  partOfSpeech: PartOfSpeech;
  meanings: readonly string[];
};

export type Homograph = SpelledReading & { partOfSpeech: PartOfSpeech; definitions: string[] };

// Wiktionary's labels for what isn't another reading. Nobody reads a bare word as a prefix or suffix,
// like `ים`, “sea”, as the plural `־ִים`.
const NEVER_A_READING = ['name', 'prefix', 'suffix'];

export type HomographSearch = {
  // Wiktionary's, for the note's own word, which it may file as several.
  ownPartsOfSpeech: PartOfSpeech[];
  homographs: Homograph[];
};

export const NOTHING_FOUND: HomographSearch = { ownPartsOfSpeech: [], homographs: [] };

/**
 * The other words `note`'s word could be read as without niqqud, each with its everyday
 * definitions. None when neither its niqqud nor its meanings say which word it is.
 */
export function homographsOf(lookup: DictionaryLookup, note: SpelledWord): HomographSearch {
  if (lookup.match !== 'exact') return NOTHING_FOUND;
  const { entries } = lookup;
  const ownReading =
    note.wordPointed.trim() === ''
      ? entries.find((entry) => meansTheSame(entry, note))?.pointed
      : note.wordPointed;
  if (ownReading === undefined) return NOTHING_FOUND;

  const own = ownEntries(entries, ownReading, note);
  const key = toLookupKey(note.word);
  const homographs = entries.flatMap((entry) => {
    const reading = readingSpelledAs(entry, key);
    const definitions = everydayMeanings(entry.definitions);
    if (
      reading === undefined ||
      definitions.length === 0 ||
      NEVER_A_READING.includes(entry.wiktionaryPartOfSpeech) ||
      own.includes(entry) ||
      // The Reading card asks for the English, so either word would be a right answer.
      meansTheSame(entry, note) ||
      hasPresentReadAs(entry, ownReading)
    ) {
      return [];
    }
    return [{ ...reading, partOfSpeech: entry.partOfSpeech, definitions }];
  });
  return {
    ownPartsOfSpeech: [...new Set(own.map((entry) => entry.partOfSpeech))],
    homographs,
  };
}

// By its reading, since the note's niqqud may come from a source that points the word another
// way, and its own entry would then be listed as a word to tell it apart from. Two words can
// share a reading, like פָּרָה, “cow” and “to be fruitful”, so the part of speech picks the
// note's own among them, unless none has it: the note may file the word under another part of
// speech than Wiktionary does. Two can share that too, like גֶּזֶר, “carrot” and “shred”, so
// the English picks among those, unless none has it: the note may word it another way. Its own
// word is every entry under that one's etymology, since Wiktionary files one word as two parts of
// speech too, like תָּדִיר, “frequent” and “frequently”.
function ownEntries(
  entries: readonly DictionaryEntry[],
  ownReading: string,
  note: SpelledWord,
): DictionaryEntry[] {
  const sameReading = entries.filter((entry) =>
    readingsOf(entry).some((reading) => isSameReading(reading, ownReading)),
  );
  const samePartOfSpeech = sameReading.filter((entry) => entry.partOfSpeech === note.partOfSpeech);
  if (samePartOfSpeech.length === 0) return sameReading;
  const sameMeaning = samePartOfSpeech.filter((entry) => meansTheSame(entry, note));
  const picked = sameMeaning.length === 0 ? samePartOfSpeech : sameMeaning;
  return sameReading.filter((entry) =>
    picked.some(
      (mine) => mine.title === entry.title && mine.etymologyNumber === entry.etymologyNumber,
    ),
  );
}

/** Whether some sense of `entry` is among the English `meanings`. */
export function meansTheSame(
  entry: DictionaryEntry,
  { meanings }: Pick<SpelledWord, 'meanings'>,
): boolean {
  return sharedSenses(meanings, entry.definitions).length > 0;
}

// Such a verb is the note's own word in another role, as מוֹרֶה is both “teacher” and “teaches”.
function hasPresentReadAs(entry: DictionaryEntry, pointed: string): boolean {
  return (
    entry.partOfSpeech === 'verb' &&
    entry.verb.presents.some((present) => isSameReading(present, pointed))
  );
}

/** Every way `entry` is pointed as a word of its own. */
export function readingsOf(entry: DictionaryEntry): string[] {
  return [
    ...(entry.pointed === undefined ? [] : [entry.pointed]),
    ...entry.alternatives,
    ...(entry.partOfSpeech === 'verb'
      ? [...entry.verb.infinitives.map(({ pointed }) => pointed), ...entry.verb.femininePasts]
      : []),
  ];
}
