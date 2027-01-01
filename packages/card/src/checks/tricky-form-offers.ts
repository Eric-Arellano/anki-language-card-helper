import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { isSamePointedText, isSameReading } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import type { CardInputsDraft } from '../inputs.ts';
import type { TrickyFormOffer } from '../tricky-forms.ts';
import { changedAdjectiveFeminines, changedNounFeminines } from './changed-feminines.ts';
import { irregularPlurals } from './irregular-plurals.ts';

/**
 * The word's forms that are hard enough to guess to offer a card for, those to offer first before the
 * rest. There may be more than a word has room for. `entry` is the word's own in Wiktionary, if known.
 */
export function trickyFormOffers(
  inputs: CardInputsDraft,
  entry: DictionaryEntry | undefined,
): TrickyFormOffer[] {
  const offers = offersByPartOfSpeech(inputs, entry);
  // The same plural typed under both genders is one offer.
  return offers.filter(
    (offer, index) =>
      offers.findIndex((other) => isSamePointedText(other.form, offer.form)) === index,
  );
}

function offersByPartOfSpeech(
  { partOfSpeech, noun, adjective, wordPointed, meanings }: CardInputsDraft,
  entry: DictionaryEntry | undefined,
): TrickyFormOffer[] {
  switch (partOfSpeech) {
    case 'noun': {
      const feminineEnglish = feminineDefinition(noun.feminine, entry);
      return [
        ...irregularPlurals(noun, wordPointed, meanings, feminineEnglish),
        ...changedNounFeminines(noun, wordPointed, feminineEnglish),
      ];
    }
    case 'adjective':
      return changedAdjectiveFeminines(adjective, wordPointed, meanings);
    default:
      return [];
  }
}

function feminineDefinition(feminine: string, entry: DictionaryEntry | undefined): string {
  if (entry?.partOfSpeech !== 'noun') return '';
  const own = entry.noun.feminineDefinitions.find((each) =>
    isSameReading(each.feminine, feminine.trim()),
  );
  return own?.definition ?? '';
}
