// The deck's other words for the English typed, and what a save makes of them: which ones the card
// names, and which of their cards name it back. That is, when to search, what holds while a search
// runs, and what a save writes when one fails.

import type { AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { meaningsFromHtml, otherWordsFromHtml } from '@anki-hebrew/card/meanings/html.ts';
import {
  changesToOtherNotes,
  type DeckNote,
  type OtherNoteChange,
} from '@anki-hebrew/card/meanings/other-notes.ts';
import {
  type DeckWord,
  type OtherWords,
  otherWordsToName,
} from '@anki-hebrew/card/meanings/other-words.ts';
import { toComparisonKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { findSameMeaningNotes } from '#lib/anki/same-meaning-notes.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';

export type DeckWords = ReturnType<typeof createDeckWords>;

/** What a save writes about the words that share its English. */
export type Naming = {
  /** The words each meaning will name. */
  names: OtherWords;
  /** The other words whose cards name the wrong words after the save. */
  otherNoteChanges: readonly OtherNoteChange[];
};

export function createDeckWords({
  anki,
  word,
  meanings,
  ownWords,
  ownNoteId,
  heldMeaningsHtml,
}: {
  anki: AnkiReadClient;
  /** The word as another card names it. */
  word: () => string;
  /** The English of each meaning on the card. */
  meanings: () => readonly string[];
  /** How the word itself is spelled, to leave out its own notes. */
  ownWords: () => readonly string[];
  /** The word's own note, whose spelling the learner may have changed. */
  ownNoteId: () => number | undefined;
  /** The word's `Meanings` in Anki now, blank for a new word. */
  heldMeaningsHtml: () => string;
}) {
  const heldNames = $derived(otherWordsFromHtml(heldMeaningsHtml()));
  const heldMeanings = $derived(meaningsFromHtml(heldMeaningsHtml()).map(({ english }) => english));
  // Counted, since the search runs again only for another query.
  let timesAskedAgain = $state(0);

  const search = searchAfterTyping(
    () =>
      meanings().length === 0
        ? undefined
        : // Those in Anki too, since the words that share one name this word until the save.
          { meanings: [...new Set([...meanings(), ...heldMeanings])], timesAskedAgain },
    ({ meanings }) => findSameMeaningNotes(anki, meanings),
  );

  // The last answer stays while a newer search runs, so the page doesn't flicker as the learner types.
  let answer: readonly DeckNote[] | undefined = $state.raw();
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

  /** The word as it is now, which stays so while a save waits for a search. */
  const currentWord = $derived({
    word: word(),
    meanings: meanings(),
    noteId: ownNoteId(),
    spellings: ownWords().map(toComparisonKey),
    meaningsBefore: heldMeanings,
  });
  type CurrentWord = typeof currentWord;

  function withoutOwnNotes(
    found: readonly DeckNote[],
    { noteId, spellings }: CurrentWord,
  ): DeckWord[] {
    return found.filter((note) => note.noteId !== noteId && !spellings.includes(note.spelling));
  }

  function namingFrom(found: readonly DeckNote[], savedWord: CurrentWord): Naming {
    return {
      names: otherWordsToName(savedWord.meanings, withoutOwnNotes(found, savedWord)),
      otherNoteChanges: changesToOtherNotes(savedWord, found),
    };
  }

  const others = $derived(withoutOwnNotes(answer ?? [], currentWord));
  const naming = $derived(
    answer === undefined
      ? { names: heldNames, otherNoteChanges: [] }
      : namingFrom(answer, currentWord),
  );

  return {
    /** The deck's other words for the English or close to it, as last searched. `otherWordsFor` picks. */
    get others(): readonly DeckWord[] {
      return others;
    },

    /** Why the last search failed, if it did. */
    get problem(): Problem | undefined {
      return problem;
    },

    /**
     * What a save would write, as last searched. While no search has answered, each meaning names the
     * words it names in Anki, and no other word changes.
     */
    get naming(): Naming {
      return naming;
    },

    /** As `naming`, once the search under way answers, for a save that may come before it does. */
    async settledNaming(): Promise<Naming> {
      const wordWhenAsked = currentWord;
      const shown = naming;
      try {
        const found = await search.current;
        return found === undefined ? shown : namingFrom(found, wordWhenAsked);
      } catch {
        return { names: heldNames, otherNoteChanges: [] };
      }
    },

    /** Searches again for the same English, once the deck may have changed. */
    searchAgain(): void {
      timesAskedAgain += 1;
    },
  };
}
