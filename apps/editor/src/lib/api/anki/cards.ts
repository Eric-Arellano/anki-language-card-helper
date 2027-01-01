import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { getJson, postJsonForReply } from '#lib/api/http.ts';

/** The card types the learner turned off for new words, which Anki's config keeps. */
export function fetchCardTypesOff(
  fetch: typeof globalThis.fetch,
): Promise<readonly OptionalCardType[]> {
  return getJson('/api/anki/card-types-off', fetch);
}

/** Turns a card type on or off for new words. */
export function turnCardType(cardType: OptionalCardType, on: boolean): Promise<void> {
  return postJsonForReply('/api/anki/card-types-off', { cardType, on });
}

/** How many cards of a type are on, and so could be turned off, and how many could be turned on. The
 * last leaves out a card Anki suspended itself, because the learner kept failing it. */
export type CardCounts = { on: number; off: number };

export type CardsInDeck = Record<OptionalCardType, CardCounts>;

/** Counts the cards already in the deck. */
export function fetchCardsInDeck(): Promise<CardsInDeck> {
  return getJson('/api/anki/cards-in-deck');
}

/** Turns every card of a type on or off, and answers with the new counts. */
export function turnCardsInDeck(cardType: OptionalCardType, on: boolean): Promise<CardsInDeck> {
  return postJsonForReply('/api/anki/cards-in-deck', { cardType, on });
}
