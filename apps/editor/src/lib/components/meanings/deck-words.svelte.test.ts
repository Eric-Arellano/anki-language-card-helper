// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createDeckWords } from './deck-words.svelte.ts';

const mechonit = noteInfo('מכונית');
const namesMechonit = new Map([['car', ['מְכוֹנִית']]]);
// What the card names in Anki, which a search that answers replaces.
const heldNames = new Map([['car', ['רֶכֶב']]]);

let stop: () => void = () => {};

/** The other words of a card that means “car”, in a deck with מכונית. */
function startCar({ ownNoteId }: { ownNoteId?: number } = {}) {
  let meanings = $state.raw(['car']);
  let failing = false;
  const { anki } = fakeAnki({
    findNotes: () => {
      if (failing) throw new Error('Anki is closed');
      return [mechonit.noteId];
    },
    notesInfo: () => [mechonit],
  });
  let deckWords: ReturnType<typeof createDeckWords> | undefined;
  stop = $effect.root(() => {
    deckWords = createDeckWords({
      anki,
      meanings: () => meanings,
      ownWords: () => ['אוטו'],
      ownNoteId: () => ownNoteId,
      heldNames: () => heldNames,
    });
  });
  flushSync();
  if (deckWords === undefined) throw new Error('The effect never ran');
  return {
    deckWords,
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
    expect(deckWords.names).toEqual(heldNames);
    await searchAnswers();
    expect(deckWords.names).toEqual(namesMechonit);
  });

  test('goes by the last answer while a newer search runs', async () => {
    const { deckWords, type } = startCar();
    await searchAnswers();
    type(['car', 'vehicle']);
    expect(deckWords.names).toEqual(namesMechonit);
    type(['car (any kind)']);
    expect(deckWords.names).toEqual(new Map());
  });

  test('leaves out the word’s own note, however the word is now spelled', async () => {
    const { deckWords } = startCar({ ownNoteId: mechonit.noteId });
    await searchAnswers();
    expect(deckWords.others).toEqual([]);
    expect(await deckWords.settledNames()).toEqual(new Map());
  });

  describe('when a save comes before the search answers', () => {
    test('has it wait for the answer', async () => {
      const { deckWords } = startCar();
      const names = deckWords.settledNames();
      await searchAnswers();
      expect(await names).toEqual(namesMechonit);
    });
  });

  describe('when the search fails', () => {
    test('says so, and goes back to the names Anki holds', async () => {
      const { deckWords, type, failFromNowOn } = startCar();
      await searchAnswers();
      failFromNowOn();
      type(['car', 'vehicle']);
      const names = deckWords.settledNames();
      await searchAnswers();
      expect(deckWords.problem?.message).toBe(APP_BUG_MESSAGE);
      expect(deckWords.names).toEqual(heldNames);
      expect(await names).toEqual(heldNames);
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
