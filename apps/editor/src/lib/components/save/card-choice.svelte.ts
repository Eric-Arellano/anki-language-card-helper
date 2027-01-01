// Which of a word's cards the learner wants. Of the cards a save makes, it suspends those of a type that
// Settings has off, and those the learner leaves out. Of the cards the word already has, it changes only
// those the learner changes, in the save bar or, for a tricky form, in its section.

import {
  CARD_TYPES,
  type CardType,
  type OptionalCardType,
  SETTINGS_CARD_TYPES,
  type SettingsCardType,
  TRICKY_FORM_CARD_TYPES,
} from '@anki-hebrew/anki/card-types.ts';
import type { SameEnglish } from '@anki-hebrew/card/meanings/other-words.ts';
import type { HeldCards, LoadedNote } from '#lib/api/anki/notes.ts';

/** Why the learner may not want a word's Writing card. */
export type WritingReason = { kind: 'rare' } | ({ kind: 'sameEnglish' } & SameEnglish);

type Chosen = {
  subject: LoadedNote | string;
  cards: Partial<Record<OptionalCardType, boolean>>;
};

export type CardChoice = ReturnType<typeof createCardChoice>;

export function createCardChoice({
  word,
  heldNote,
  heldCards,
  cardsMade,
  cardTypesOffForNewWords,
  isRareWord,
  sameEnglish,
}: {
  word: () => string;
  /** The note being edited, or `undefined` for a new word. */
  heldNote: () => LoadedNote | undefined;
  /** The cards it has, or `undefined` until Anki answers. */
  heldCards: () => HeldCards | undefined;
  /** The cards Anki adds with the save. */
  cardsMade: () => readonly CardType[];
  cardTypesOffForNewWords: () => readonly SettingsCardType[];
  isRareWord: () => boolean;
  /** The deck's words for the same English, if it has any. */
  sameEnglish: () => SameEnglish | undefined;
}) {
  // A choice lasts until a save, which answers with another note, or until another new word is typed.
  const subject = $derived(heldNote() ?? word());
  let chosen: Chosen = $state.raw({ subject: '', cards: {} });
  const chosenCards = $derived(chosen.subject === subject ? chosen.cards : {});

  // Anki keeps a card whose fields were emptied, so filling them in again makes no other.
  const made = $derived(cardsMade().filter((card) => heldCards()?.[card] === undefined));
  const optionalMade = $derived(SETTINGS_CARD_TYPES.filter((cardType) => made.includes(cardType)));
  // One that is off in Settings isn't offered, so a learner who never wants it never reads about it.
  const offered = $derived(
    optionalMade.filter((cardType) => !cardTypesOffForNewWords().includes(cardType)),
  );
  const suspended = $derived(
    optionalMade.filter((cardType) => !offered.includes(cardType) || !isOn(cardType)),
  );

  const offeredInDeck = $derived(
    SETTINGS_CARD_TYPES.filter((cardType) => {
      const on = heldCards()?.[cardType];
      // The learner studies one that is on, whatever Settings says of new words.
      return on === true || (on === false && !cardTypesOffForNewWords().includes(cardType));
    }),
  );
  const changeable = $derived([...offeredInDeck, ...TRICKY_FORM_CARD_TYPES]);
  const turnedOff = $derived(
    changeable.filter((cardType) => heldCards()?.[cardType] === true && !isOn(cardType)),
  );
  const turnedOn = $derived(
    changeable.filter((cardType) => heldCards()?.[cardType] === false && isOn(cardType)),
  );

  function isOn(cardType: OptionalCardType): boolean {
    const startsOff = cardType === 'Writing' && heldNote() === undefined && isRareWord();
    return chosenCards[cardType] ?? heldCards()?.[cardType] ?? !startsOff;
  }

  const writingReason = $derived.by((): WritingReason | undefined => {
    if (heldNote() !== undefined || !offered.includes('Writing')) return undefined;
    if (isRareWord()) return { kind: 'rare' };
    const same = sameEnglish();
    return same && { kind: 'sameEnglish', ...same };
  });

  return {
    /** The cards the save makes that the learner may leave out. */
    get offered(): readonly SettingsCardType[] {
      return offered;
    },

    /**
     * The cards the word already has that the save bar lets the learner turn off or on. A tricky form's
     * is left out, since its own section does.
     */
    get offeredInDeck(): readonly SettingsCardType[] {
      return offeredInDeck;
    },

    /** Whether the learner gets a card that is offered, or a tricky form's. */
    isOn,

    choose(cardType: OptionalCardType, on: boolean): void {
      chosen = { subject, cards: { ...chosenCards, [cardType]: on } };
    },

    get writingReason(): WritingReason | undefined {
      return writingReason;
    },

    /** The cards the word already has that the save turns off, and those it turns on. */
    get turnedOff(): readonly OptionalCardType[] {
      return turnedOff;
    },
    get turnedOn(): readonly OptionalCardType[] {
      return turnedOn;
    },

    /** Whether a word that Anki holds has a card to turn off or on. */
    get hasChanges(): boolean {
      return turnedOff.length > 0 || turnedOn.length > 0;
    },

    get cardTypesToSuspend(): readonly OptionalCardType[] {
      return [...suspended, ...turnedOff];
    },

    /** The cards the save makes, without those it suspends. */
    get cardsToStudy(): readonly CardType[] {
      return made.filter((card) => !suspended.some((cardType) => cardType === card));
    },

    /** The cards the learner studies now, before the save. */
    get cardsStudied(): readonly CardType[] {
      return CARD_TYPES.filter((card) => heldCards()?.[card] === true);
    },
  };
}
