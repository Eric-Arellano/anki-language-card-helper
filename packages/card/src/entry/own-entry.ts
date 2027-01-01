import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { isSameReading } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import type { CardInputsDraft } from '../inputs.ts';
import { meansTheSame, readingsOf, type SpelledWord } from '../reading-hint/homographs.ts';

/**
 * The entry for a word whose learner picked none: the only one with its niqqud and part of speech, or
 * where several have both, like גֶּזֶר, “carrot” and “shred”, the only one that shares some of its English
 * `meanings`. `undefined` where that leaves none or several, since only the learner knows which they mean.
 */
export function onlyEntryFor(
  { candidates }: DictionaryLookup,
  {
    wordPointed,
    partOfSpeech,
    meanings,
  }: Pick<CardInputsDraft, 'wordPointed' | 'partOfSpeech'> & Pick<SpelledWord, 'meanings'>,
): DictionaryCandidate | undefined {
  if (wordPointed.trim() === '') return undefined;
  const fitting = candidates.filter(
    (candidate) =>
      candidate.partOfSpeech === partOfSpeech &&
      readingsOf(candidate).some((reading) => isSameReading(reading, wordPointed.trim())),
  );
  if (fitting.length <= 1) return fitting[0];
  const [entry, ...others] = fitting.filter((candidate) => meansTheSame(candidate, { meanings }));
  return others.length === 0 ? entry : undefined;
}
