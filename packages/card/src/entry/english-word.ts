// Which Hebrew words a learner may want by a word they typed in English. They always choose, since
// even an only match can be the wrong word: “doctor” is a whole sense only of דּוֹקְטוֹר, the title.
//
// **Open:** “one” finds אֶחָד but not אַחַת, which counting uses, since Wiktionary files אחת as a form of אחד.

import { englishFit } from '@anki-hebrew/dictionary/english.ts';
import { senseKeys } from '@anki-hebrew/dictionary/senses.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { englishSingulars } from '../english-plural.ts';
import { isRareSense } from '../meanings/rare-senses.ts';

// Everyday English that Wiktionary's definitions lack, as they say it. Wiktionary still chooses the
// Hebrew.
const WIKTIONARYS_ENGLISH: Readonly<Record<string, string>> = {
  mom: 'mother',
  mommy: 'mother',
  mum: 'mother',
  mama: 'mother',
  dad: 'father',
  daddy: 'father',
  papa: 'father',
  grandma: 'grandmother',
  granny: 'grandmother',
  grandpa: 'grandfather',
  home: 'house',
  fridge: 'refrigerator',
  tv: 'television',
  // היה is “to exist”.
  'to be': 'to exist',
  // יש is “someone/something has” and “there is or are; there exist(s)”.
  'to have': 'something has',
  'there is': 'there exist',
  'there are': 'there exist',
};

/**
 * The English to look `typed` up by, the closest to it first: “know” may be the verb “to know”, and
 * “shoes” is also looked up as “shoe”.
 */
export function englishSpellings(typed: string): string[] {
  const words = senseKeys([typed]);
  const asVerbs = words.filter((word) => !word.startsWith('to ')).map((word) => `to ${word}`);
  const inWiktionary = [...words, ...asVerbs].flatMap((word) => WIKTIONARYS_ENGLISH[word] ?? []);
  return [...new Set([...words, ...inWiktionary, ...asVerbs, ...words.flatMap(singularPhrases)])];
}

function singularPhrases(phrase: string): string[] {
  const words = phrase.split(' ');
  return englishSingulars(words.at(-1) ?? '').map((last) =>
    [...words.slice(0, -1), last].join(' '),
  );
}

/** A word whose definition gives the English, and that definition. */
export type EnglishMatch = { candidate: DictionaryCandidate; definition: string };

/** `exact` has the English as a whole everyday sense. `others` only mention it, or are rare or names. */
export type EnglishMatches = { exact: EnglishMatch[]; others: EnglishMatch[] };

// How well a definition gives the English, best first.
const EVERYDAY_SENSE = 0;
const RARE_SENSE_OR_NAME = 1;
const MENTION = 2;

type RankedMatch = EnglishMatch & { rank: number; spelling: number; sense: number };

/**
 * Those of `candidates` that `spellings` find, each with the definition that gives the English best.
 * The closest spelling comes first, then the word with that meaning nearest the top of its entry.
 */
export function englishMatches(
  spellings: readonly string[],
  candidates: readonly DictionaryCandidate[],
): EnglishMatches {
  const matches = candidates
    // Wiktionary defines a root as it does a word, but nobody says one.
    .filter(({ wiktionaryPartOfSpeech }) => wiktionaryPartOfSpeech !== 'root')
    .flatMap((candidate) => bestMatch(spellings, candidate) ?? [])
    .toSorted(compareMatches);
  return {
    exact: matches.filter(({ rank }) => rank === EVERYDAY_SENSE).map(withoutRank),
    others: matches.filter(({ rank }) => rank !== EVERYDAY_SENSE).map(withoutRank),
  };
}

function withoutRank({ candidate, definition }: RankedMatch): EnglishMatch {
  return { candidate, definition };
}

function bestMatch(
  spellings: readonly string[],
  candidate: DictionaryCandidate,
): RankedMatch | undefined {
  return candidate.definitions
    .flatMap((definition, sense) =>
      spellings.flatMap((english, spelling): RankedMatch[] => {
        const rank = rankOf(candidate, definition, english);
        return rank === undefined ? [] : [{ candidate, definition, rank, spelling, sense }];
      }),
    )
    .toSorted(compareMatches)[0];
}

function rankOf(
  candidate: DictionaryCandidate,
  definition: string,
  english: string,
): number | undefined {
  const fit = englishFit(definition, english);
  if (fit === undefined) return undefined;
  if (fit === 'mention') return MENTION;
  return candidate.wiktionaryPartOfSpeech === 'name' || isRareSense(definition)
    ? RARE_SENSE_OR_NAME
    : EVERYDAY_SENSE;
}

function compareMatches(a: RankedMatch, b: RankedMatch): number {
  return a.rank - b.rank || a.spelling - b.spelling || a.sense - b.sense;
}
