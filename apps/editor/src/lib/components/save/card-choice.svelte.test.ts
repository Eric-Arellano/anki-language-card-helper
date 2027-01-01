// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import type { CardType, SettingsCardType } from '@anki-hebrew/anki/card-types.ts';
import type { SameEnglish } from '@anki-hebrew/card/meanings/other-words.ts';
import { describe, expect, test } from 'vitest';
import type { HeldCards, LoadedNote } from '#lib/api/anki/notes.ts';
import { kelevNote } from '#tests/real-notes.ts';
import { createCardChoice } from './card-choice.svelte.ts';

type Situation = {
  word: string;
  heldNote: LoadedNote | undefined;
  heldCards: HeldCards | undefined;
  cardsMade: readonly CardType[];
  cardTypesOffForNewWords: readonly SettingsCardType[];
  isRareWord: boolean;
  sameEnglish: SameEnglish | undefined;
};

const alsoCar: SameEnglish = { words: ['מְכוֹנִית'], senses: ['car'] };

function choiceIn(changes: Partial<Situation> = {}) {
  const situation: Situation = $state({
    word: 'ספר',
    heldNote: undefined,
    heldCards: undefined,
    cardsMade: ['Reading', 'Writing', 'Listening'],
    cardTypesOffForNewWords: [],
    isRareWord: false,
    sameEnglish: undefined,
    ...changes,
  });
  const choice = createCardChoice({
    word: () => situation.word,
    heldNote: () => situation.heldNote,
    heldCards: () => situation.heldCards,
    cardsMade: () => situation.cardsMade,
    cardTypesOffForNewWords: () => situation.cardTypesOffForNewWords,
    isRareWord: () => situation.isRareWord,
    sameEnglish: () => situation.sameEnglish,
  });
  return { choice, situation };
}

function outcome({
  offered,
  cardsToStudy,
  cardTypesToSuspend,
}: ReturnType<typeof createCardChoice>) {
  return { offered, cardsToStudy, cardTypesToSuspend };
}

describe('createCardChoice', () => {
  test('keeps every card until the learner leaves one out', () => {
    const { choice } = choiceIn();
    expect(outcome(choice)).toEqual({
      offered: ['Writing', 'Listening'],
      cardsToStudy: ['Reading', 'Writing', 'Listening'],
      cardTypesToSuspend: [],
    });
    choice.choose('Listening', false);
    expect(outcome(choice)).toEqual({
      offered: ['Writing', 'Listening'],
      cardsToStudy: ['Reading', 'Writing'],
      cardTypesToSuspend: ['Listening'],
    });
    choice.choose('Listening', true);
    expect(choice.cardTypesToSuspend).toEqual([]);
  });

  test('suspends a type that is off in Settings, without offering it', () => {
    expect(outcome(choiceIn({ cardTypesOffForNewWords: ['Writing'] }).choice)).toEqual({
      offered: ['Listening'],
      cardsToStudy: ['Reading', 'Listening'],
      cardTypesToSuspend: ['Writing'],
    });
  });

  test.each<{ cardTypesOffForNewWords: SettingsCardType[] }>([
    { cardTypesOffForNewWords: [] },
    { cardTypesOffForNewWords: ['Listening'] },
  ])(
    'neither offers nor suspends a card the word doesn’t make, with $cardTypesOffForNewWords off',
    (off) => {
      expect(outcome(choiceIn({ cardsMade: ['Reading', 'Writing'], ...off }).choice)).toEqual({
        offered: ['Writing'],
        cardsToStudy: ['Reading', 'Writing'],
        cardTypesToSuspend: [],
      });
    },
  );

  test('forgets the choice once another word is typed', () => {
    const { choice, situation } = choiceIn();
    choice.choose('Writing', false);
    situation.word = 'שולחן';
    expect(choice.cardTypesToSuspend).toEqual([]);
  });

  describe('for a rare word', () => {
    test('leaves out Writing, until the learner wants it', () => {
      const { choice } = choiceIn({ isRareWord: true });
      expect(choice.cardTypesToSuspend).toEqual(['Writing']);
      choice.choose('Writing', true);
      expect(choice.cardTypesToSuspend).toEqual([]);
    });

    test('says so, even where the deck has a word for the same English', () => {
      const { choice } = choiceIn({ isRareWord: true, sameEnglish: alsoCar });
      expect(choice.writingReason).toEqual({ kind: 'rare' });
    });
  });

  describe('when the deck has a word for the same English', () => {
    test('says so, and keeps Writing', () => {
      const { choice } = choiceIn({ sameEnglish: alsoCar });
      expect(choice.writingReason).toEqual({ kind: 'sameEnglish', ...alsoCar });
      expect(choice.cardTypesToSuspend).toEqual([]);
    });

    test('says nothing where Writing is off in Settings', () => {
      const { choice } = choiceIn({ sameEnglish: alsoCar, cardTypesOffForNewWords: ['Writing'] });
      expect(choice.writingReason).toBeUndefined();
    });
  });

  describe('for a word in the deck', () => {
    function choiceForKelev(heldCards: HeldCards | undefined, changes: Partial<Situation> = {}) {
      return choiceIn({ heldNote: kelevNote(), heldCards, cardsMade: [], ...changes });
    }

    function changesInDeck({
      offeredInDeck,
      turnedOn,
      turnedOff,
      cardTypesToSuspend,
      hasChanges,
    }: ReturnType<typeof createCardChoice>) {
      return { offeredInDeck, turnedOn, turnedOff, cardTypesToSuspend, hasChanges };
    }

    test('changes only the cards the learner changes, and nothing once they change back', () => {
      const { choice } = choiceForKelev({ Reading: true, Writing: false, Listening: true });
      const unchanged = {
        offeredInDeck: ['Writing', 'Listening'],
        turnedOn: [],
        turnedOff: [],
        cardTypesToSuspend: [],
        hasChanges: false,
      };
      expect(choice.cardsStudied).toEqual(['Reading', 'Listening']);
      expect(changesInDeck(choice)).toEqual(unchanged);
      choice.choose('Writing', true);
      choice.choose('Listening', false);
      expect(changesInDeck(choice)).toEqual({
        ...unchanged,
        turnedOn: ['Writing'],
        turnedOff: ['Listening'],
        cardTypesToSuspend: ['Listening'],
        hasChanges: true,
      });
      choice.choose('Writing', false);
      choice.choose('Listening', true);
      expect(changesInDeck(choice)).toEqual(unchanged);
    });

    test('offers a type that is off in Settings only while its card is on', () => {
      const cardTypesOffForNewWords: SettingsCardType[] = ['Writing', 'Listening'];
      const { choice } = choiceForKelev(
        { Writing: false, Listening: true },
        { cardTypesOffForNewWords },
      );
      expect(choice.offeredInDeck).toEqual(['Listening']);
      expect(choice.cardTypesToSuspend).toEqual([]);
    });

    test('offers nothing until Anki says which cards the word has', () => {
      const { choice } = choiceForKelev(undefined);
      expect(choice.offeredInDeck).toEqual([]);
    });

    test('turns a tricky form’s card off and on, and leaves it out of the save bar’s choice', () => {
      const { choice, situation } = choiceForKelev(
        { Reading: true, 'Tricky form 1': true },
        { cardTypesOffForNewWords: ['Writing', 'Listening'] },
      );
      choice.choose('Tricky form 1', false);
      expect(changesInDeck(choice)).toEqual({
        offeredInDeck: [],
        turnedOn: [],
        turnedOff: ['Tricky form 1'],
        cardTypesToSuspend: ['Tricky form 1'],
        hasChanges: true,
      });
      situation.heldNote = kelevNote();
      situation.heldCards = { Reading: true, 'Tricky form 1': false };
      choice.choose('Tricky form 1', true);
      expect(choice.turnedOn).toEqual(['Tricky form 1']);
      expect(choice.cardTypesToSuspend).toEqual([]);
    });

    test('goes by Anki once the word is saved, rather than by the choice before', () => {
      const { choice, situation } = choiceForKelev({ Writing: true });
      choice.choose('Writing', false);
      situation.heldNote = kelevNote();
      expect(choice.hasChanges).toBe(false);
    });

    test('offers a card that the save makes as an add does, and gives no reason', () => {
      const { choice } = choiceForKelev(
        { Reading: true },
        { cardsMade: ['Writing', 'Listening'], isRareWord: true, sameEnglish: alsoCar },
      );
      expect(outcome(choice)).toEqual({
        offered: ['Writing', 'Listening'],
        cardsToStudy: ['Writing', 'Listening'],
        cardTypesToSuspend: [],
      });
      expect(choice.writingReason).toBeUndefined();
      choice.choose('Listening', false);
      expect(choice.cardTypesToSuspend).toEqual(['Listening']);
    });

    test('never suspends a card that Anki kept after its fields were emptied', () => {
      const { choice } = choiceForKelev(
        { Reading: true, Listening: true },
        { cardsMade: ['Listening'], cardTypesOffForNewWords: ['Listening'] },
      );
      expect(outcome(choice)).toEqual({ offered: [], cardsToStudy: [], cardTypesToSuspend: [] });
    });
  });
});
