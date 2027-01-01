// What Wiktionary has for the word typed, and the entry picked for it: when to look the word up, what
// a pick fills in, and when the pick no longer fits.
//
// The word may be typed in Hebrew or English, and its letters say which.
// *Rejected: a box or a switch for English, because it is one more thing to understand before the first
// word. Rejected: asking Claude for the Hebrew, because it needs a key and a wait, for the few words that
// Wiktionary lacks.*

import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import {
  type EnglishMatches,
  englishMatches,
  englishSpellings,
} from '@anki-hebrew/card/entry/english-word.ts';
import {
  type EntryPick,
  inputsForAnotherWord,
  pickEntry,
} from '@anki-hebrew/card/entry/entry-pick.ts';
import { onlyEntryFor } from '@anki-hebrew/card/entry/own-entry.ts';
import { NO_CHOICES, type PrefillChoices } from '@anki-hebrew/card/entry/prefill.ts';
import { hebrewWord } from '@anki-hebrew/card/inputs.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings/filled.ts';
import { lookUpEnglish } from '@anki-hebrew/dictionary/english.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import type { DictionaryEntry, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { isEnglish } from '@anki-hebrew/hebrew/letters.ts';
import { dictionaryIndex } from '#lib/api/dictionary.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';

/** Wiktionary's answer for the word typed, by the language it was typed in. */
export type WordAnswer =
  | ({ language: 'hebrew' } & DictionaryLookup)
  | ({ language: 'english' } & EnglishMatches);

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
  // Until the learner undoes the pick or types another word.
  let picked: EntryPick | undefined = $state.raw(restoredPick);
  const english = $derived(isEnglish(draft.inputs.word) ? draft.inputs.word.trim() : undefined);
  const search = searchAfterTyping(() => {
    // Once an entry is picked, the word it filled in isn't looked up again.
    if (picked !== undefined) return undefined;
    return draft.inputs.word.trim() || undefined;
  }, lookUpTyped);
  // Kept once it comes, for a word in Anki, whose learner has no need to pick its entry.
  let answer: WordAnswer | undefined = $state.raw();
  $effect(() => {
    let superseded = false;
    search.current?.then(
      (found) => {
        if (!superseded) answer = found;
      },
      () => {
        // The word's own section says that the lookup failed.
      },
    );
    return () => {
      superseded = true;
    };
  });

  function entryAmong(
    found: WordAnswer | undefined,
    meanings: readonly string[],
  ): DictionaryEntry | undefined {
    return found?.language === 'hebrew'
      ? onlyEntryFor(found, { ...draft.inputs, meanings })
      : undefined;
  }

  const entry = $derived.by(() => {
    if (picked !== undefined || !isInAnki()) return picked?.entry;
    return entryAmong(
      answer,
      filledMeanings(draft.inputs.meanings).map(({ english }) => english),
    );
  });
  const deckWords = $derived([hebrewWord(draft.inputs), ...(picked ? [picked.entry.title] : [])]);

  return {
    /** The English typed to find the Hebrew word by, until an entry is picked for it. */
    get english(): string | undefined {
      return english;
    },

    /** Wiktionary's answer, as `searchAfterTyping` gives it. */
    get answer(): Promise<WordAnswer | undefined> | undefined {
      return search.current;
    },

    get picked(): EntryPick | undefined {
      return picked;
    },

    /**
     * The word's own entry: the one picked, or for a word in Anki, the only one that fits it and the
     * English on its card. A new word's learner still has the entries in front of them to pick from.
     */
    get entry(): DictionaryEntry | undefined {
      return entry;
    },

    /** `entry` to ask Claude about the word with, for these `meanings`, once Wiktionary has answered. */
    async entryToAskWith(meanings: readonly string[]): Promise<DictionaryEntry | undefined> {
      if (picked !== undefined || !isInAnki()) return picked?.entry;
      try {
        return entryAmong(await search.current, meanings);
      } catch {
        // The word's own section says that the lookup failed.
        return undefined;
      }
    },

    /** What the picked entry offers beside the inputs. */
    get choices(): PrefillChoices {
      return picked?.choices ?? NO_CHOICES;
    },

    /** The words to search the deck for: the word as typed in Hebrew, and the picked entry's title. */
    get deckWords(): string[] {
      return deckWords;
    },

    pick(entry: DictionaryEntry): void {
      const filled = pickEntry($state.snapshot(draft.inputs), entry, {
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

async function lookUpTyped(word: string): Promise<WordAnswer> {
  if (!isEnglish(word)) return { language: 'hebrew', ...(await lookUp(word, dictionaryIndex)) };
  const spellings = englishSpellings(word);
  const entries = await lookUpEnglish(spellings, dictionaryIndex);
  return { language: 'english', ...englishMatches(spellings, entries) };
}
