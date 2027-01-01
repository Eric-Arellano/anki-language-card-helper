// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import type { CardType, OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import type { SameEnglish } from '@anki-hebrew/card/meanings/other-words.ts';
import { describe, expect, test } from 'vitest';
import { createCardChoice } from './card-choice.svelte.ts';

type Situation = {
  word: string;
  isNewWord: boolean;
  cardsMade: readonly CardType[];
  cardTypesOff: readonly OptionalCardType[];
  isRareWord: boolean;
  sameEnglish: SameEnglish | undefined;
};

const alsoCar: SameEnglish = { words: ['מְכוֹנִית'], senses: ['car'] };

function choiceIn(changes: Partial<Situation> = {}) {
  const situation: Situation = $state({
    word: 'ספר',
    isNewWord: true,
    cardsMade: ['Reading', 'Writing', 'Listening'],
    cardTypesOff: [],
    isRareWord: false,
    sameEnglish: undefined,
    ...changes,
  });
  const choice = createCardChoice({
    word: () => situation.word,
    isNewWord: () => situation.isNewWord,
    cardsMade: () => situation.cardsMade,
    cardTypesOff: () => situation.cardTypesOff,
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
    expect(outcome(choiceIn({ cardTypesOff: ['Writing'] }).choice)).toEqual({
      offered: ['Listening'],
      cardsToStudy: ['Reading', 'Listening'],
      cardTypesToSuspend: ['Writing'],
    });
  });

  test.each<{ cardTypesOff: OptionalCardType[] }>([
    { cardTypesOff: [] },
    { cardTypesOff: ['Listening'] },
  ])('neither offers nor suspends a card the word doesn’t make, with $cardTypesOff off', (off) => {
    expect(outcome(choiceIn({ cardsMade: ['Reading', 'Writing'], ...off }).choice)).toEqual({
      offered: ['Writing'],
      cardsToStudy: ['Reading', 'Writing'],
      cardTypesToSuspend: [],
    });
  });

  test('goes by Settings alone for a card that an edit makes', () => {
    const edit = { isNewWord: false, isRareWord: true, sameEnglish: alsoCar };
    const { choice } = choiceIn({
      ...edit,
      cardsMade: ['Writing', 'Listening'],
      cardTypesOff: ['Listening'],
    });
    expect(outcome(choice)).toEqual({
      offered: [],
      cardsToStudy: ['Writing'],
      cardTypesToSuspend: ['Listening'],
    });
    expect(choice.writingReason).toBeUndefined();
  });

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
      const { choice } = choiceIn({ sameEnglish: alsoCar, cardTypesOff: ['Writing'] });
      expect(choice.writingReason).toBeUndefined();
    });
  });
});
