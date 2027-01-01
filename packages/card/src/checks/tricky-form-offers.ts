import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import type { CardInputsDraft } from '../inputs.ts';
import type { TrickyFormOffer } from '../tricky-forms.ts';
import { irregularPlurals } from './irregular-plurals.ts';

/**
 * The word's forms that are hard enough to guess to offer a card for, those to offer first before the
 * rest. There may be more than a word has room for.
 */
export function trickyFormOffers({
  partOfSpeech,
  noun,
  wordPointed,
  meanings,
}: CardInputsDraft): TrickyFormOffer[] {
  const offers = partOfSpeech === 'noun' ? irregularPlurals(noun, wordPointed, meanings) : [];
  // The same plural typed under both genders is one offer.
  return offers.filter(
    (offer, index) =>
      offers.findIndex((other) => isSamePointedText(other.form, offer.form)) === index,
  );
}
