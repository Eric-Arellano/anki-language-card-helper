// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { searchAfterTyping } from './search-after-typing.svelte.ts';
import { TYPING_PAUSE_MS } from './typing-pause.ts';

type Query = { word: string };

const ask = vi.fn(async ({ word }: Query) => `found ${word}`);
let stop: () => void = () => {};

/** Searches for `query`, then for whatever `type` is given, and collects each search that `{#await}` would show. */
function startSearch(query: Query | undefined) {
  let latest = $state.raw(query);
  const shown: (Promise<string | undefined> | undefined)[] = [];
  stop = $effect.root(() => {
    const search = searchAfterTyping(() => latest, ask);
    $effect(() => {
      shown.push(search.current);
    });
  });
  flushSync();
  function type(next: Query | undefined) {
    latest = next;
    flushSync();
  }
  return { shown, type };
}

beforeEach(() => {
  vi.useFakeTimers();
  ask.mockClear();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('searchAfterTyping', () => {
  test('asks once typing pauses', async () => {
    const { shown } = startSearch({ word: 'כלב' });
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS - 1);
    expect(ask).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(ask).toHaveBeenCalledExactlyOnceWith({ word: 'כלב' });
    expect(await shown[0]).toBe('found כלב');
  });

  test('keeps its search for an equal query in a new object', async () => {
    const { shown, type } = startSearch({ word: 'כלב' });
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
    type({ word: 'כלב' });
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
    expect(shown).toHaveLength(1);
    expect(ask).toHaveBeenCalledOnce();
  });

  test('asks only the newer query when typing goes on', async () => {
    const { shown, type } = startSearch({ word: 'כל' });
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS - 1);
    type({ word: 'כלב' });
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
    expect(ask).toHaveBeenCalledExactlyOnceWith({ word: 'כלב' });
    expect(await Promise.all(shown)).toEqual([undefined, 'found כלב']);
  });

  test('searches nothing without a query', async () => {
    const { shown, type } = startSearch(undefined);
    type({ word: 'כלב' });
    type(undefined);
    await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
    expect(shown).toEqual([undefined, expect.any(Promise), undefined]);
    expect(ask).not.toHaveBeenCalled();
  });
});
