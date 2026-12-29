// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { type CardInputsDraft, emptyInputsDraft } from '@anki-hebrew/card/inputs.ts';
import { NO_CHOICES } from '@anki-hebrew/card/prefill.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createWordLookup } from './word-lookup.svelte.ts';

// `lookUp`'s own tests read the index.
vi.mock('@anki-hebrew/dictionary/lookup.ts', () => ({ lookUp: vi.fn() }));

const kelev = realEntry('כלב', 'noun');
const shulchan = realEntry('שולחן', 'noun');
const foundKelev: DictionaryLookup = { match: 'exact', candidates: [kelev], titleHasEntry: true };

let stop: () => void = () => {};

/** The lookup of `typed`, and `type`, which types another word over it. */
function lookupOf(typed: Partial<CardInputsDraft>, { inAnki = false } = {}) {
  const draft = $state({ inputs: { ...emptyInputsDraft(), ...typed } });
  let lookup!: ReturnType<typeof createWordLookup>;
  stop = $effect.root(() => {
    lookup = createWordLookup({ draft, restoredPick: undefined, isInAnki: () => inAnki });
    // Searches as the page would, which shows the answer.
    $effect(() => void lookup.answer);
  });
  flushSync();
  function type(word: string) {
    draft.inputs.word = word;
    lookup.retype();
    flushSync();
  }
  return { draft, lookup, type };
}

function lookedUp(): string[] {
  return vi.mocked(lookUp).mock.calls.map(([word]) => word);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(lookUp).mockReset().mockResolvedValue(foundKelev);
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('createWordLookup', () => {
  test('looks up the word typed', async () => {
    const { lookup } = lookupOf({ word: ' כלבים ' });
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
    expect(await lookup.answer).toEqual(foundKelev);
    expect(lookedUp()).toEqual(['כלבים']);
    expect(lookup.picked).toBeUndefined();
    expect(lookup.choices).toEqual(NO_CHOICES);
    expect(lookup.deckWords).toEqual([' כלבים ']);
  });

  test('looks nothing up for English letters, until the word has Hebrew ones', async () => {
    const { lookup, type } = lookupOf({ word: 'kelev' });
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
    expect(lookup.needsHebrewLetters).toBe(true);
    expect(lookup.answer).toBeUndefined();
    expect(lookedUp()).toEqual([]);

    type('כלב');
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
    expect(lookup.needsHebrewLetters).toBe(false);
    expect(lookedUp()).toEqual(['כלב']);
  });

  describe('once an entry is picked', () => {
    test('fills in the inputs, and stops looking up', async () => {
      const { draft, lookup } = lookupOf({ word: 'כלבים' });
      lookup.pick(kelev);
      flushSync();
      await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
      expect(draft.inputs.word).toBe('כלב');
      expect(draft.inputs.wordPointed).toBe('כֶּלֶב');
      expect(lookup.picked?.candidate).toEqual(kelev);
      expect(lookup.answer).toBeUndefined();
      expect(lookedUp()).toEqual([]);
    });

    test('searches the deck for its title too', () => {
      const { lookup } = lookupOf({ word: 'כלבים' }, { inAnki: true });
      lookup.pick(kelev);
      expect(lookup.deckWords).toEqual(['כלבים', 'כלב']);
    });

    test('fills only the blanks of a word that Anki holds', () => {
      const { draft, lookup } = lookupOf({ word: 'כלבים' }, { inAnki: true });
      lookup.pick(kelev);
      expect(draft.inputs.word).toBe('כלבים');
      expect(draft.inputs.wordPointed).toBe('כֶּלֶב');
      expect(lookup.picked?.onlyBlanks).toBe(true);
    });

    test('undoes it, and looks the word up as typed', async () => {
      const typed = { word: 'כלבים', meanings: [{ english: 'dog' }] };
      const { draft, lookup } = lookupOf(typed);
      lookup.pick(kelev);
      lookup.unpick();
      flushSync();
      await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
      expect(draft.inputs).toEqual({ ...emptyInputsDraft(), ...typed });
      expect(lookup.picked).toBeUndefined();
      expect(lookedUp()).toEqual(['כלבים']);
    });

    test('drops it for another word, and looks that up', async () => {
      const { draft, lookup, type } = lookupOf({ word: 'כלב' });
      lookup.pick(kelev);
      type('חתול');
      await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
      expect(draft.inputs).toEqual({ ...emptyInputsDraft(), word: 'חתול' });
      expect(lookup.picked).toBeUndefined();
      expect(lookedUp()).toEqual(['חתול']);
    });

    test('keeps it for another spelling of its word', () => {
      const { draft, lookup, type } = lookupOf({ word: 'שולחן' });
      lookup.pick(shulchan);
      type('שלחן');
      expect(draft.inputs.wordPointed).toBe('שֻׁלְחָן');
      expect(lookup.picked?.candidate).toEqual(shulchan);
    });
  });
});
