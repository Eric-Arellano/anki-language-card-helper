import { rewordFirstSense } from '@anki-hebrew/dictionary/senses.ts';
import { changedFeminine } from '@anki-hebrew/hebrew/feminine.ts';
import { filledMeanings } from '../meanings/filled.ts';
import type { MeaningLine } from '../meanings/line.ts';
import type { AdjectiveInputs } from '../parts-of-speech/adjective.ts';
import type { NounDraft } from '../parts-of-speech/noun.ts';
import type { TrickyFormOffer } from '../tricky-forms.ts';

/** The feminine in `noun`, if it sounds different enough from the word to offer a card for. */
export function changedNounFeminines(
  noun: NounDraft,
  wordPointed: string,
  // What the feminine's own entry says it means, or blank.
  feminineEnglish: string,
): TrickyFormOffer[] {
  if (noun.gender !== 'm' || noun.pluralOnly) return [];
  const prompt = rewordFirstSense(feminineEnglish, (sense) => sense);
  return offersOf(wordPointed, noun.feminine, prompt);
}

/** The feminine in `adjective`, if it sounds different enough from the word to offer a card for. */
export function changedAdjectiveFeminines(
  { feminine }: AdjectiveInputs,
  wordPointed: string,
  meanings: readonly MeaningLine[],
): TrickyFormOffer[] {
  // The first meaning is the one the card leads with.
  const [meaning] = filledMeanings(meanings);
  const prompt = rewordFirstSense(meaning?.english ?? '', (sense) => `${sense} (feminine)`);
  return offersOf(wordPointed, feminine, prompt);
}

function offersOf(wordPointed: string, feminine: string, prompt: string): TrickyFormOffer[] {
  const masculine = wordPointed.trim();
  const form = feminine.trim();
  const kind = changedFeminine({ masculine, feminine: form });
  return kind === undefined ? [] : [{ form, reason: { kind, masculine }, prompt, answer: form }];
}
