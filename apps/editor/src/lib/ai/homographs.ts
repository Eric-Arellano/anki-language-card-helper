// The other words a note's spelling could be read as without niqqud, which both the suggestions
// and the check tell Claude about, so a Reading hint can be judged against them.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { QueryEntries } from '@anki-hebrew/dictionary/entries.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { readingSpelled } from '@anki-hebrew/dictionary/readings.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { isSameReading, toLookupKey } from '@anki-hebrew/hebrew/normalize.ts';

export type Homograph = { pointed: string; partOfSpeech: PartOfSpeech; definitions: string[] };

/**
 * The other words `word` could be read as without niqqud: the entries spelled `word` other than
 * the note's own. None when `pointed` is blank, since then nothing tells the note's own entry
 * apart.
 */
export function homographsOf(
  lookup: DictionaryLookup,
  word: string,
  pointed: string,
  partOfSpeech: PartOfSpeech,
): Homograph[] {
  if (lookup.match !== 'exact' || pointed.trim() === '') return [];
  const key = toLookupKey(word);
  // By its reading, since the note's niqqud may come from a source that points the word another
  // way, and its own entry would then be listed as a word to tell it apart from. Two words can
  // share a reading, like פָּרָה, “cow” and “to be fruitful”, so the part of speech picks the
  // note's own among them, unless none has it: the note may file the word under another part of
  // speech than Wiktionary does. Its own word is every entry under that one's etymology, since
  // Wiktionary files one word as two parts of speech too, like תָּדִיר, “frequent” and
  // “frequently”.
  const sameReading = lookup.candidates.filter((candidate) =>
    readingsOf(candidate).some((own) => isSameReading(own, pointed)),
  );
  const samePartOfSpeech = sameReading.filter(
    (candidate) => candidate.partOfSpeech === partOfSpeech,
  );
  const own =
    samePartOfSpeech.length === 0
      ? sameReading
      : sameReading.filter((candidate) =>
          samePartOfSpeech.some(
            (mine) =>
              mine.title === candidate.title && mine.etymologyNumber === candidate.etymologyNumber,
          ),
        );
  return lookup.candidates.flatMap((candidate) => {
    const spelled = readingSpelled(candidate, key);
    if (spelled === undefined || own.includes(candidate)) return [];
    return [
      {
        pointed: spelled,
        partOfSpeech: candidate.partOfSpeech,
        definitions: candidate.definitions,
      },
    ];
  });
}

function readingsOf(candidate: DictionaryCandidate): string[] {
  return [
    ...(candidate.pointed === undefined ? [] : [candidate.pointed]),
    ...candidate.alternatives,
    ...(candidate.partOfSpeech === 'verb'
      ? candidate.verb.infinitives.map(({ pointed }) => pointed)
      : []),
  ];
}

/** `word`'s homographs, looked up in `index`. */
export async function lookUpHomographs(
  index: QueryEntries,
  word: string,
  pointed: string,
  partOfSpeech: PartOfSpeech,
): Promise<Homograph[]> {
  return homographsOf(await lookUp(word, index), word, pointed, partOfSpeech);
}

/** `homographs` as a prompt lists them, under what the note's spelling could also be. */
export function homographLines(homographs: readonly Homograph[]): string {
  return [
    'Without niqqud, its spelling could also be:',
    ...homographs.map(
      ({ pointed, partOfSpeech, definitions }) =>
        `- ${pointed} (${partOfSpeech}): ${definitions.join('; ')}`,
    ),
  ].join('\n');
}
