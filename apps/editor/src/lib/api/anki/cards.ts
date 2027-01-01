import type { SettingsCardType } from '@anki-hebrew/anki/card-types.ts';
import { getJson, postJsonForReply } from '#lib/api/http.ts';

export function fetchCardTypesOffForNewWords(
  fetch: typeof globalThis.fetch,
): Promise<readonly SettingsCardType[]> {
  return getJson('/api/anki/card-types-off', fetch);
}

export function turnCardTypeForNewWords(cardType: SettingsCardType, on: boolean): Promise<void> {
  return postJsonForReply('/api/anki/card-types-off', { cardType, on });
}

/** How many cards of a type are on, and so could be turned off, and how many could be turned on. The
 * last leaves out a card Anki suspended itself, because the learner kept failing it. */
export type CardCounts = { on: number; off: number };

export type CardsInDeck = Record<SettingsCardType, CardCounts>;

/** Counts the cards already in the deck. */
export function fetchCardsInDeck(): Promise<CardsInDeck> {
  return getJson('/api/anki/cards-in-deck');
}

/** Turns every card of a type on or off, and answers with the new counts. */
export function turnCardsInDeck(cardType: SettingsCardType, on: boolean): Promise<CardsInDeck> {
  return postJsonForReply('/api/anki/cards-in-deck', { cardType, on });
}
