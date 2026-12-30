// The deck's other words for the English typed, and which of them the card will name: when to search,
// what holds while a search runs, and what a save writes when one fails.

import type { AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import {
  type DeckWord,
  type OtherWords,
  otherWordsToName,
} from '@anki-hebrew/card/meanings/other-words.ts';
import { findSameMeaningNotes, type SameMeaningNote } from '#lib/anki/same-meaning-notes.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';

export type DeckWords = ReturnType<typeof createDeckWords>;

export function createDeckWords({
  anki,
  meanings,
  ownWords,
  ownNoteId,
  heldNames,
}: {
  anki: AnkiReadClient;
  /** The English of each meaning on the card. */
  meanings: () => readonly string[];
  /** How the word itself is spelled, to leave out its own notes. */
  ownWords: () => readonly string[];
  /** The word's own note, whose spelling the learner may have changed. */
  ownNoteId: () => number | undefined;
  /** The words that the card names in Anki now. */
  heldNames: () => OtherWords;
}) {
  const search = searchAfterTyping(
    () => (meanings().length === 0 ? undefined : { meanings: meanings(), words: ownWords() }),
    ({ meanings, words }) => findSameMeaningNotes(anki, meanings, words),
  );

  // The last answer stays while a newer search runs, so the page doesn't flicker as the learner types.
  let answer: readonly SameMeaningNote[] | undefined = $state.raw();
  let problem: Problem | undefined = $state.raw();

  $effect(() => {
    const latest = search.current;
    if (latest === undefined) {
      answer = undefined;
      problem = undefined;
      return;
    }
    let replaced = false;
    latest.then(
      (found) => {
        if (replaced || found === undefined) return;
        answer = found;
        problem = undefined;
      },
      (error) => {
        if (replaced) return;
        answer = undefined;
        problem = describeError(error);
      },
    );
    return () => {
      replaced = true;
    };
  });

  function withoutOwn(found: readonly SameMeaningNote[]): DeckWord[] {
    return found.filter(({ noteId }) => noteId !== ownNoteId());
  }

  const others = $derived(withoutOwn(answer ?? []));
  const names = $derived(answer === undefined ? heldNames() : otherWordsToName(meanings(), others));

  return {
    /** The deck's other words for the English, as last searched. */
    get others(): readonly DeckWord[] {
      return others;
    },

    /** Why the last search failed, if it did. */
    get problem(): Problem | undefined {
      return problem;
    },

    /** The words each meaning will name, or those it names in Anki while no search has answered. */
    get names(): OtherWords {
      return names;
    },

    /** As `names`, once the search under way answers, for a save that may come before it does. */
    async settledNames(): Promise<OtherWords> {
      const asked = meanings();
      const shown = names;
      try {
        const found = await search.current;
        return found === undefined ? shown : otherWordsToName(asked, withoutOwn(found));
      } catch {
        return heldNames();
      }
    },
  };
}
