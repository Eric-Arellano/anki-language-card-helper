// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { meaningsToAnkiFieldHtml } from '@anki-hebrew/card/meanings/html.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createDeckWords } from './deck-words.svelte.ts';

const mechonit = noteInfo('מכונית');
const namesMechonit = new Map([['car', ['מְכוֹנִית']]]);
// What the card names in Anki, which a search that answers replaces.
const heldNames = new Map([['car', ['רֶכֶב']]]);
const heldMeaningsHtml = meaningsToAnkiFieldHtml([{ english: 'car' }], heldNames);

let stop: () => void = () => {};

/** The other words of a card that means “car”, in a deck with מכונית. */
function startCar({ ownNoteId }: { ownNoteId?: number } = {}) {
  let meanings = $state.raw(['car']);
  let failing = false;
  let inDeck = mechonit;
  const { anki, calls } = fakeAnki({
    findNotes: () => {
      if (failing) throw new Error('Anki is closed');
      return [inDeck.noteId];
    },
    notesInfo: () => [inDeck],
  });
  let deckWords: ReturnType<typeof createDeckWords> | undefined;
  stop = $effect.root(() => {
    deckWords = createDeckWords({
      anki,
      word: () => 'אוֹטוֹ',
      meanings: () => meanings,
      ownWords: () => ['אוטו'],
      ownNoteId: () => ownNoteId,
      heldMeaningsHtml: () => heldMeaningsHtml,
    });
  });
  flushSync();
  if (deckWords === undefined) throw new Error('The effect never ran');
  return {
    deckWords,
    calls,
    changeInAnki(mod: number) {
      inDeck = { ...mechonit, mod };
    },
    type(next: string[]) {
      meanings = next;
      flushSync();
    },
    failFromNowOn() {
      failing = true;
    },
  };
}

async function searchAnswers() {
  await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('createDeckWords', () => {
  test('gives the names Anki holds until the search answers', async () => {
    const { deckWords } = startCar();
    expect(deckWords.naming.names).toEqual(heldNames);
    await searchAnswers();
    expect(deckWords.naming.names).toEqual(namesMechonit);
  });

  test('goes by the last answer while a newer search runs', async () => {
    const { deckWords, type } = startCar();
    await searchAnswers();
    type(['car', 'vehicle']);
    expect(deckWords.naming.names).toEqual(namesMechonit);
    type(['car (any kind)']);
    expect(deckWords.naming.names).toEqual(new Map());
  });

  test('leaves out the word’s own note, however the word is now spelled', async () => {
    const { deckWords } = startCar({ ownNoteId: mechonit.noteId });
    await searchAnswers();
    expect(deckWords.others).toEqual([]);
    expect(await deckWords.settledNaming()).toEqual({ names: new Map(), otherNoteChanges: [] });
  });

  // Such a word names this one until the save.
  test('searches for the English that Anki holds too, once the learner changes it', async () => {
    const { type, calls } = startCar();
    type(['vehicle']);
    await searchAnswers();
    expect(calls[0]?.params).toEqual({
      query: String.raw`"note:Hebrew" ("Meanings:re:\bvehicle\b" OR "Meanings:re:\bcar\b")`,
    });
  });

  test('has a save wait for a search it asked for again', async () => {
    const { deckWords, changeInAnki } = startCar();
    await searchAnswers();
    changeInAnki(mechonit.mod + 1);
    deckWords.searchAgain();
    const naming = deckWords.settledNaming();
    await searchAnswers();
    expect((await naming).otherNoteChanges.map(({ mod }) => mod)).toEqual([mechonit.mod + 1]);
  });

  describe('when a save comes before the search answers', () => {
    test('has it wait for the answer', async () => {
      const { deckWords } = startCar();
      const naming = deckWords.settledNaming();
      await searchAnswers();
      expect((await naming).names).toEqual(namesMechonit);
    });
  });

  describe('when the search fails', () => {
    test('says so, and goes back to the names Anki holds', async () => {
      const { deckWords, type, failFromNowOn } = startCar();
      await searchAnswers();
      failFromNowOn();
      type(['car', 'vehicle']);
      const naming = deckWords.settledNaming();
      await searchAnswers();
      expect(deckWords.problem?.message).toBe(APP_BUG_MESSAGE);
      expect(deckWords.naming.names).toEqual(heldNames);
      expect((await naming).names).toEqual(heldNames);
    });

    test('forgets the failure once there is nothing to search for', async () => {
      const { deckWords, type, failFromNowOn } = startCar();
      failFromNowOn();
      await searchAnswers();
      type([]);
      expect(deckWords.problem).toBeUndefined();
    });
  });
});
