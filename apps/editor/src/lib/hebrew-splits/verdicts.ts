// English that everyday Hebrew splits between words, as “to know” is לדעת for a fact and להכיר for a person.
// `pnpm hebrew-splits:ask-claude` writes `verdicts.json`, and its README section says when to.
//
// A verdict that isn't a split is there only so that no later run pays to ask about it again.

import { asidesTellApart } from '@anki-hebrew/dictionary/senses.ts';

/** One Hebrew word, unpointed, and the part of the English it is for, as “a fact” is. */
export type SplitWord = { word: string; part: string };

export type Verdict = {
  /** One sense, as `senseKeys` gives it. */
  english: string;
  /** A hash of the words and definitions Claude was asked about. */
  askedAbout: string;
} & ({ verdict: 'split'; words: SplitWord[] } | { verdict: 'synonyms' | 'neither' });

/** A split word's meaning, as a card would say it: “to know (a fact)”. */
export function meaningOf(english: string, { part }: SplitWord): string {
  return `${english} (${part})`;
}

/** Whether a card with any of these words' meanings tells it from each of the others. */
export function areToldApart(english: string, words: readonly SplitWord[]): boolean {
  return words.every((ours) =>
    words.every(
      (theirs) =>
        ours === theirs ||
        asidesTellApart([meaningOf(english, ours)], [meaningOf(english, theirs)]),
    ),
  );
}
