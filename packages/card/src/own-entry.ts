import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { isSameReading } from '@anki-hebrew/hebrew/normalize.ts';
import { readingsOf } from './checks/homographs.ts';
import type { CardInputsDraft } from './inputs.ts';

/**
 * The entry for a word whose learner picked none: the only one with its niqqud and part of speech.
 * `undefined` where none has both, or several do, since only the learner knows which they mean.
 */
export function onlyEntryFor(
  { candidates }: DictionaryLookup,
  { wordPointed, partOfSpeech }: Pick<CardInputsDraft, 'wordPointed' | 'partOfSpeech'>,
): DictionaryCandidate | undefined {
  if (wordPointed.trim() === '') return undefined;
  const [entry, ...others] = candidates.filter(
    (candidate) =>
      candidate.partOfSpeech === partOfSpeech &&
      readingsOf(candidate).some((reading) => isSameReading(reading, wordPointed.trim())),
  );
  return others.length === 0 ? entry : undefined;
}
