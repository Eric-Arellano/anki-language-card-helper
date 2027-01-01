// What the save bar says about saving a word: why it can't yet, and the cards it makes.
import type { CardType } from '@anki-hebrew/anki/card-types.ts';
import type { LinkedInput } from './input-ids.ts';

/** An input still blank, with the name the bar gives it. */
export type NeededInput = { input: LinkedInput; name: string };

/** Why the word can't be saved yet. */
export type SaveBlocker =
  | { kind: 'setupProblem' }
  // The learner hasn't touched the card, so whatever is starred is still blank.
  | { kind: 'untouched' }
  | { kind: 'needed'; inputs: readonly NeededInput[] }
  // The word may turn out to need a hint.
  | { kind: 'lookingUpReadings' }
  | { kind: 'unchanged' };

export const STILL_NEEDED = 'Still needed:';

export function blockerMessage(blocker: SaveBlocker): string {
  switch (blocker.kind) {
    // The header says what the problem is, so the bar points there.
    case 'setupProblem':
      return "Anki can't take this word until you fix the problem at the top of the page.";
    // Every starred field would make a long list, and the stars already mark them.
    case 'untouched':
      return 'Fill in the starred fields.';
    case 'needed':
      return `${STILL_NEEDED} ${blocker.inputs.map(({ name }) => name).join(', ')}`;
    case 'lookingUpReadings':
      return 'Checking whether your word needs a hint.';
    case 'unchanged':
      return 'No changes to save.';
  }
}

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five'];
const list = new Intl.ListFormat('en', { type: 'conjunction' });

/** "a Reading card", or `cardsNamed` for several. */
export function oneCardOrMore(cards: readonly CardType[]): string {
  return cards.length === 1 ? `a ${cards[0]} card` : cardsNamed(cards);
}

/** "Writing card", or "Writing and Listening cards". */
export function cardsOfTypes(cards: readonly CardType[]): string {
  return `${list.format(cards)} ${cards.length === 1 ? 'card' : 'cards'}`;
}

/** "Writing card is", or "Writing and Listening cards are". */
export function cardsAre(cards: readonly CardType[]): string {
  return `${cardsOfTypes(cards)} ${cards.length === 1 ? 'is' : 'are'}`;
}

/** How many `cards` there are, and their names: "two cards: Reading and Writing". */
export function cardsNamed(cards: readonly CardType[]): string {
  const count = `${NUMBERS[cards.length] ?? cards.length} ${cards.length === 1 ? 'card' : 'cards'}`;
  return `${count}: ${list.format(cards)}`;
}
