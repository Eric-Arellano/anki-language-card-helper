// What Wiktionary has for the word typed, and the entry picked for it: when to look the word up, what
// a pick fills in, and when the pick no longer fits.

import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { type EntryPick, inputsForAnotherWord, pickEntry } from '@anki-hebrew/card/entry-pick.ts';
import { NO_CHOICES, type PrefillChoices } from '@anki-hebrew/card/prefill.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { hasHebrewLetters, hasLatinLetters } from '@anki-hebrew/hebrew/letters.ts';
import { dictionaryIndex } from '#lib/api/dictionary.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';

export type WordLookup = ReturnType<typeof createWordLookup>;

/** The lookup of `draft`'s word. `draft` must be a state proxy, since a pick and its undo write its inputs. */
export function createWordLookup({
  draft,
  restoredPick,
  isInAnki,
}: {
  draft: Pick<CardDraft, 'inputs'>;
  restoredPick: EntryPick | undefined;
  // Once Anki holds the word, a pick fills only what the draft leaves blank.
  isInAnki: () => boolean;
}) {
  // Until the human undoes the pick or types another word.
  let picked: EntryPick | undefined = $state.raw(restoredPick);
  // English, or Hebrew spelled in English letters. No lookup could find it, and "no entry" would
  // send the learner on to make a card from it.
  const needsHebrewLetters = $derived(
    hasLatinLetters(draft.inputs.word) && !hasHebrewLetters(draft.inputs.word),
  );
  const search = searchAfterTyping(
    () => {
      // Once an entry is picked, the word it filled in isn't looked up again.
      if (picked !== undefined || needsHebrewLetters) return undefined;
      return draft.inputs.word.trim() || undefined;
    },
    (word) => lookUp(word, dictionaryIndex),
  );
  const deckWords = $derived([draft.inputs.word, ...(picked ? [picked.candidate.title] : [])]);

  return {
    get needsHebrewLetters(): boolean {
      return needsHebrewLetters;
    },

    /** Wiktionary's answer, as `searchAfterTyping` gives it. */
    get answer(): Promise<DictionaryLookup | undefined> | undefined {
      return search.current;
    },

    get picked(): EntryPick | undefined {
      return picked;
    },

    /** What the picked entry offers beside the inputs. */
    get choices(): PrefillChoices {
      return picked?.choices ?? NO_CHOICES;
    },

    /** The words to search the deck for: the word as typed, and the picked entry's title. */
    get deckWords(): string[] {
      return deckWords;
    },

    pick(candidate: DictionaryCandidate): void {
      const filled = pickEntry($state.snapshot(draft.inputs), candidate, {
        onlyBlanks: isInAnki(),
      });
      draft.inputs = filled.inputs;
      picked = filled.picked;
    },

    /** Undoes the pick, so the word as typed offers its entries again. */
    unpick(): void {
      if (picked === undefined) return;
      draft.inputs = picked.before;
      picked = undefined;
    },

    /** Drops the pick, and what it filled in, once the word typed over it is another word. */
    retype(): void {
      const inputs = picked && inputsForAnotherWord(picked, draft.inputs.word);
      if (inputs === undefined) return;
      draft.inputs = inputs;
      picked = undefined;
    },
  };
}
