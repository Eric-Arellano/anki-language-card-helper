// The English that two or more common Hebrew words share, which Claude then judges. English and Hebrew both
// come from Wiktionary, so this finds many pairs that aren't splits.

import { isRareSense } from '@anki-hebrew/card/meanings/rare-senses.ts';
import type { QueryEntries } from '@anki-hebrew/dictionary/entries.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { senseKeys } from '@anki-hebrew/dictionary/senses.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';

/** What one dictionary entry says of a word. Two entries can share a spelling. */
export type WordEntry = { pointed?: string; partOfSpeech: string; definitions: string[] };

/** A word as the learner types it, so a verb is its infinitive where Wiktionary gives one. */
export type CandidateWord = { word: string; entries: WordEntry[] };

export type Candidate = { english: string; words: CandidateWord[] };

// Nobody learns these as a word with this English.
const NOT_WORDS: readonly string[] = ['character', 'name', 'prefix', 'root', 'suffix'];

// Well-known splits that no two common words share, since Wiktionary words them differently: לבקש is “to ask
// for”. One common word is enough to ask about these, and Claude adds the other.
const KNOWN_SPLITS: readonly string[] = [
  'can',
  'change',
  'floor',
  'free',
  'hot',
  'late',
  'to ask',
  'to call',
  'to lend',
  'to practice',
  'to rent',
  'to wash',
];

/** The Hebrew spellings common enough to ask about. */
export type CommonSpellings = {
  words: readonly string[];
  /** Spellings that count only as a verb’s infinitive, which is rarer than the verb. */
  infinitives: readonly string[];
};

function typedSpelling(entry: DictionaryEntry): string {
  const infinitive =
    entry.partOfSpeech === 'verb'
      ? entry.verb.infinitives.find(({ unpointed }) => unpointed !== undefined)?.unpointed
      : undefined;
  return infinitive ?? entry.title;
}

// Not by any of its other forms, since a common spelling is often a form of some rare word too.
function isSpelled(entry: DictionaryEntry, key: string): boolean {
  const infinitives = entry.partOfSpeech === 'verb' ? entry.verb.infinitives : [];
  return [entry.title, ...infinitives.map(({ pointed, unpointed }) => unpointed ?? pointed)].some(
    (spelling) => toLookupKey(spelling) === key,
  );
}

async function entriesSpelled(
  spelling: string,
  queryEntries: QueryEntries,
): Promise<DictionaryEntry[]> {
  const { entries } = await lookUp(spelling, queryEntries);
  return entries.filter(
    (entry) =>
      !NOT_WORDS.includes(entry.wiktionaryPartOfSpeech) && isSpelled(entry, toLookupKey(spelling)),
  );
}

function toWordEntry(entry: DictionaryEntry, definitions: string[]): WordEntry {
  return {
    ...(entry.pointed !== undefined && { pointed: entry.pointed }),
    partOfSpeech: entry.wiktionaryPartOfSpeech,
    definitions,
  };
}

/** `word` with all its everyday definitions, or `undefined` if the dictionary lacks it. */
export async function dictionaryWord(
  word: string,
  queryEntries: QueryEntries,
): Promise<CandidateWord | undefined> {
  const entries = (await entriesSpelled(word, queryEntries))
    .map((entry) =>
      toWordEntry(
        entry,
        entry.definitions.filter((definition) => !isRareSense(definition)),
      ),
    )
    .filter(({ definitions }) => definitions.length > 0);
  return entries.length === 0 ? undefined : { word, entries };
}

/**
 * Each English sense that two or more of the common words give, or one for `KNOWN_SPLITS`, with the
 * definitions that give it, in alphabetical order.
 */
export async function findCandidates(
  { words: commonWords, infinitives }: CommonSpellings,
  queryEntries: QueryEntries,
): Promise<Candidate[]> {
  const found = new Map<number, DictionaryEntry>();
  for (const spelling of commonWords) {
    for (const entry of await entriesSpelled(spelling, queryEntries)) found.set(entry.id, entry);
  }
  for (const spelling of infinitives) {
    for (const entry of await entriesSpelled(spelling, queryEntries)) {
      if (
        toLookupKey(typedSpelling(entry)) === toLookupKey(spelling) &&
        entry.partOfSpeech === 'verb'
      ) {
        found.set(entry.id, entry);
      }
    }
  }

  const bySense = new Map<string, Map<string, WordEntry[]>>();
  // In the dictionary's order, so that a change to the frequent spellings reorders nothing.
  for (const entry of [...found.values()].toSorted((a, b) => a.id - b.id)) {
    const everyday = entry.definitions.filter((definition) => !isRareSense(definition));
    for (const english of senseKeys(everyday)) {
      const definitions = everyday.filter((each) => senseKeys([each]).includes(english));
      const words = bySense.get(english) ?? new Map<string, WordEntry[]>();
      const word = typedSpelling(entry);
      words.set(word, [...(words.get(word) ?? []), toWordEntry(entry, definitions)]);
      bySense.set(english, words);
    }
  }
  return [...bySense]
    .filter(([english, words]) => words.size > 1 || KNOWN_SPLITS.includes(english))
    .map(([english, words]) => ({
      english,
      words: [...words].map(([word, entries]) => ({ word, entries })),
    }))
    .toSorted((a, b) => (a.english < b.english ? -1 : 1));
}
