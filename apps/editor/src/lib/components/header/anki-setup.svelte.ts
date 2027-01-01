// Whether Anki can take a word, asked as the editor opens and whenever the learner checks again.

import { onMount } from 'svelte';
import { type AnkiSetup, fetchAnkiSetup } from '#lib/api/anki/setup.ts';
import { describeError } from '#lib/problem.ts';

// Until Anki answers, and if it can't, the learner counts as having added a word, so the help for a
// new one never flashes past the others.
const UNKNOWN_SETUP: AnkiSetup = {
  makesDeck: false,
  hasAddedWord: true,
};

export function createAnkiSetup() {
  let current: AnkiSetup = $state.raw(UNKNOWN_SETUP);

  async function check(): Promise<void> {
    try {
      current = await fetchAnkiSetup();
    } catch (error) {
      current = { ...UNKNOWN_SETUP, problem: describeError(error) };
    }
  }

  onMount(check);

  return {
    get current(): AnkiSetup {
      return current;
    },

    check,
  };
}
