// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { flushSync } from 'svelte';
import { describe, expect, test, vi } from 'vitest';
import { fetchHeldCards, type HeldCards, type LoadedNote } from '#lib/api/anki/notes.ts';
import { kelevNote } from '#tests/real-notes.ts';
import { createHeldCards } from './held-cards.svelte.ts';

vi.mock('#lib/api/anki/notes.ts', () => ({ fetchHeldCards: vi.fn() }));

describe('createHeldCards', () => {
  test('drops what it read before a save, even when Anki answers late', async () => {
    const answers: ((cards: HeldCards) => void)[] = [];
    vi.mocked(fetchHeldCards).mockImplementation(
      () => new Promise((resolve) => answers.push(resolve)),
    );
    let note: LoadedNote = $state.raw(kelevNote());
    let cards: ReturnType<typeof createHeldCards> | undefined;
    const stop = $effect.root(() => {
      cards = createHeldCards(() => note);
    });
    flushSync();
    note = kelevNote();
    flushSync();

    answers[1]?.({ Writing: false });
    await vi.waitFor(() => expect(cards?.current).toEqual({ Writing: false }));
    answers[0]?.({ Writing: true });
    await Promise.resolve();
    expect(cards?.current).toEqual({ Writing: false });

    note = kelevNote();
    expect(cards?.current).toBeUndefined();
    stop();
  });
});
