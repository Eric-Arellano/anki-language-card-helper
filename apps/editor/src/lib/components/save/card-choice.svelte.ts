// Which cards a save makes for the learner to study, and which it suspends: those of a type that
// Settings has off, and those the learner leaves out of a new word.

import {
  type CardType,
  OPTIONAL_CARD_TYPES,
  type OptionalCardType,
} from '@anki-hebrew/anki/card-types.ts';
import type { SameEnglish } from '@anki-hebrew/card/meanings/other-words.ts';

/** Why the learner may not want a word's Writing card. */
export type WritingReason = { kind: 'rare' } | ({ kind: 'sameEnglish' } & SameEnglish);

type Chosen = { word: string; cards: Partial<Record<OptionalCardType, boolean>> };

export type CardChoice = ReturnType<typeof createCardChoice>;

export function createCardChoice({
  word,
  isNewWord,
  cardsMade,
  cardTypesOff,
  isRareWord,
  sameEnglish,
}: {
  word: () => string;
  isNewWord: () => boolean;
  /** The cards Anki adds with the save. */
  cardsMade: () => readonly CardType[];
  /** Those the learner turned off for new words. */
  cardTypesOff: () => readonly OptionalCardType[];
  isRareWord: () => boolean;
  /** The deck's words for the same English, if it has any. */
  sameEnglish: () => SameEnglish | undefined;
}) {
  // With the word it was made for, since another may be typed over it.
  let chosen: Chosen = $state.raw({ word: '', cards: {} });
  const chosenCards = $derived(chosen.word === word() ? chosen.cards : {});

  const optionalMade = $derived(
    OPTIONAL_CARD_TYPES.filter((cardType) => cardsMade().includes(cardType)),
  );
  // One that is off in Settings isn't offered, so a learner who never wants it never reads about it.
  const offered = $derived(
    isNewWord() ? optionalMade.filter((cardType) => !cardTypesOff().includes(cardType)) : [],
  );
  const suspended = $derived(
    optionalMade.filter((cardType) =>
      offered.includes(cardType) ? !isOn(cardType) : cardTypesOff().includes(cardType),
    ),
  );

  function isOn(cardType: OptionalCardType): boolean {
    return chosenCards[cardType] ?? !(cardType === 'Writing' && isRareWord());
  }

  const writingReason = $derived.by((): WritingReason | undefined => {
    if (!offered.includes('Writing')) return undefined;
    if (isRareWord()) return { kind: 'rare' };
    const same = sameEnglish();
    return same && { kind: 'sameEnglish', ...same };
  });

  return {
    /** The cards the learner may leave out. */
    get offered(): readonly OptionalCardType[] {
      return offered;
    },

    /** Whether the learner gets a card that is offered. */
    isOn,

    choose(cardType: OptionalCardType, on: boolean): void {
      chosen = { word: word(), cards: { ...chosenCards, [cardType]: on } };
    },

    get writingReason(): WritingReason | undefined {
      return writingReason;
    },

    get cardTypesToSuspend(): readonly OptionalCardType[] {
      return suspended;
    },

    /** The cards the save makes, without those it suspends. */
    get cardsToStudy(): readonly CardType[] {
      return cardsMade().filter((card) => !suspended.some((cardType) => cardType === card));
    },
  };
}
