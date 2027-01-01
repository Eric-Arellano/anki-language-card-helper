// Whether the grammar's fields show, or only what sums them up. They open by themselves when
// they need the learner, and stay open once the learner has answered, so that choosing a missing gender
// doesn't take its chips away from under the cursor. Only “Done” or another pick closes them.

import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { type GrammarNeed, grammarNeeds } from '@anki-hebrew/card/grammar/needs.ts';
import { untrack } from 'svelte';
import type { LinkedInput } from '#lib/input-ids.ts';
import type { WordLookup } from '../word/word-lookup.svelte.ts';

export type GrammarFields = ReturnType<typeof createGrammarFields>;

// The ones among the fields that the save bar can name.
const LINKED: readonly LinkedInput[] = ['gender', 'wordPointed', 'pastUnpointed', 'binyan', 'root'];

/** The state of the fields of `draft`, which must be a state proxy. */
export function createGrammarFields({
  draft,
  lookup,
  isInAnki,
}: {
  draft: Pick<CardDraft, 'inputs'>;
  lookup: Pick<WordLookup, 'picked' | 'choices'>;
  isInAnki: () => boolean;
}) {
  const needs: (GrammarNeed | 'filledInByHand')[] = $derived([
    ...grammarNeeds(draft.inputs, lookup.choices),
    ...(lookup.picked === undefined && !isInAnki() ? (['filledInByHand'] as const) : []),
  ]);
  let before = untrack(() => ({ entry: lookup.picked?.entry, needs }));
  let isOpen = $state(before.needs.length > 0);

  // Before the page updates, so the fields never show for a moment and go.
  $effect.pre(() => {
    // By entry, since answering “Neither” changes the pick, and isn't another one.
    const now = { entry: lookup.picked?.entry, needs };
    if (now.entry !== before.entry) isOpen = now.needs.length > 0;
    // Only a new need, or “Done” couldn't close the fields of a word filled in by hand.
    else if (now.needs.some((need) => !before.needs.includes(need))) isOpen = true;
    before = now;
  });

  return {
    get isOpen(): boolean {
      return isOpen;
    },

    /** Whether “Done” can close them, which waits for every required part. */
    get canClose(): boolean {
      return !needs.includes('missing');
    },

    toggle(): void {
      isOpen = !isOpen;
    },

    /** Opens the fields if `input` is one of them, for a link to it. */
    show(input: LinkedInput): void {
      if (LINKED.includes(input)) isOpen = true;
    },
  };
}
