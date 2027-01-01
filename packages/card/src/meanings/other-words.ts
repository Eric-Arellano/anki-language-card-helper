// The deck's other words for a meaning. Where nothing in the English tells two words apart, each card
// names the other: “not אוֹטוֹ” under “car” on a Writing front, and “also אוֹטוֹ” elsewhere.
// *Rejected: asking the learner for a hint, because a beginner doesn't know how the words differ, and
// true synonyms don't.*
// *Rejected: accepting either word as the answer, because the learner could always type the one they
// already know.*

import { asidesTellApart, sharedSenses } from '@anki-hebrew/dictionary/senses.ts';
import { everydayMeanings } from './rare-senses.ts';

/** Another word in the deck, pointed where the deck has its niqqud, and its English. */
export type DeckWord = { word: string; meanings: readonly string[] };

/** The words each meaning names, by its English. A meaning that names none is left out. */
export type OtherWords = ReadonlyMap<string, readonly string[]>;

export const NO_OTHER_WORDS: OtherWords = new Map();

export type OtherWordsForMeaning = {
  /** Those the cards name, since nothing in `english` tells them apart. */
  named: readonly string[];
  /** What `english` shares with those, as `english` writes it. */
  sharedSenses: readonly string[];
  /** Whether each of `named` names this word back. */
  namesEachOther: boolean;
  /** Those the brackets in `english` tell apart, each with only the meanings it shares. */
  toldApart: readonly DeckWord[];
};

// A learner who sees “to take” doesn't think of a word that means it only in the Bible.
// *Rejected: leaving out “(colloquial)” and “(slang)” too, because everyday words have them, as
// Wiktionary's only meaning of אוטו does: “(colloquial) car”.*
function withoutRareMeanings({ word, meanings }: DeckWord): DeckWord {
  return { word, meanings: everydayMeanings(meanings) };
}

/** Which of the deck's other words mean `english` too, and which of them its cards name. */
export function otherWordsFor(
  english: string,
  deckWords: readonly DeckWord[],
): OtherWordsForMeaning {
  const sharing = deckWords
    .map(withoutRareMeanings)
    .filter(({ meanings }) => sharedSenses([english], meanings).length > 0);
  const named = sharing.filter(({ meanings }) => !asidesTellApart([english], meanings));
  return {
    named: [...new Set(named.map(({ word }) => word))],
    sharedSenses: sharedSenses(
      [english],
      named.flatMap(({ meanings }) => meanings),
    ),
    namesEachOther: named.every(({ meanings }) => !asidesTellApart(meanings, [english])),
    toldApart: sharing
      .filter((other) => !named.includes(other))
      .map(({ word, meanings }) => ({
        word,
        meanings: meanings.filter((theirs) => sharedSenses([theirs], [english]).length > 0),
      })),
  };
}

/** The words that each of `meanings` names. */
export function otherWordsToName(
  meanings: readonly string[],
  deckWords: readonly DeckWord[],
): OtherWords {
  return new Map(
    meanings
      .map((english) => [english, otherWordsFor(english, deckWords).named] as const)
      .filter(([, named]) => named.length > 0),
  );
}

/** The deck's words for the same English as a word, and the English they share with it. */
export type SameEnglish = { words: readonly string[]; senses: readonly string[] };

/** The words that any of `meanings` names, or `undefined` where none names one. */
export function sameEnglishAs(
  meanings: readonly string[],
  deckWords: readonly DeckWord[],
): SameEnglish | undefined {
  const others = meanings.map((english) => otherWordsFor(english, deckWords));
  const words = [...new Set(others.flatMap(({ named }) => named))];
  if (words.length === 0) return undefined;
  return { words, senses: [...new Set(others.flatMap(({ sharedSenses }) => sharedSenses))] };
}
