// What a lookup answers.

import type { Binyan } from '@anki-hebrew/hebrew/binyan.ts';
import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import type { PlainPartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';

// Pointed forms throughout, as the dictionary spells them. A list may hold several, for the learner
// to choose between, or none.
export type DictionaryNoun = {
  // `undefined` where the dictionary's gender is missing or isn't one the deck has.
  gender: { gender: Gender; pluralOnly: boolean } | undefined;
  plurals: string[];
  feminineSingulars: string[];
  femininePlurals: string[];
  // The first definition in a feminine's own entry, for each feminine that has one.
  feminineDefinitions: FeminineDefinition[];
};

export type FeminineDefinition = { feminine: string; definition: string };

export type DictionaryAdjective = {
  feminineSingulars: string[];
  masculinePlurals: string[];
  femininePlurals: string[];
};

// The unpointed spelling is the source's own, never derived from the pointed one, and is missing
// where the source gives none.
export type DictionaryInfinitive = { pointed: string; unpointed?: string };

type DictionaryVerb = {
  // `undefined` for a binyan the deck doesn't have, like hitpu'al.
  binyan: Binyan | undefined;
  infinitives: DictionaryInfinitive[];
  // For “he”, as the entry's own `pointed` is the past.
  presents: string[];
  futures: string[];
  // For “she”.
  femininePasts: string[];
  // Only a suggestion: the dictionary names one for few verbs, and not always the usual one.
  prepositions: GovernedPreposition[];
};

// A lemma: never a plural, an infinitive or a spelling that only points at one.
export type DictionaryEntry = {
  id: number;
  // The page's unpointed title, as Wiktionary spells it.
  title: string;
  pointed: string | undefined;
  // Wiktionary's own label, like `adj` or `name`, of which `partOfSpeech` is the deck's coarser view.
  wiktionaryPartOfSpeech: string;
  definitions: string[];
  // Joined with maqafs.
  roots: string[];
  // Other spellings of the same word, pointed.
  alternatives: string[];
  // Wiktionary's, when the page has more than one etymology. Entries on a page under one
  // etymology are one word, though their parts of speech differ.
  etymologyNumber?: string;
} & (
  | { partOfSpeech: 'noun'; noun: DictionaryNoun }
  | { partOfSpeech: 'verb'; verb: DictionaryVerb }
  | { partOfSpeech: 'adjective'; adjective: DictionaryAdjective }
  | { partOfSpeech: PlainPartOfSpeech }
);

export type DictionaryLookup = {
  // `possible` when nothing matched exactly, and these match only once ו and י are ignored.
  match: 'exact' | 'possible';
  entries: DictionaryEntry[];
  // Whether Wiktionary has a Hebrew entry titled with the word as typed.
  titleHasEntry: boolean;
};
