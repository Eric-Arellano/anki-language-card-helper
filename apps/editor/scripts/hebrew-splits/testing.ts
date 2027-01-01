import { readFileSync } from 'node:fs';
import {
  buildFixtureIndex,
  DICTIONARY_FIXTURE,
} from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import {
  type Candidate,
  type CandidateWord,
  dictionaryWord,
  findCandidates,
} from './candidates.ts';

/** Every candidate among the fixture dictionary's words, and how to find one of its words. */
export async function fixtureCandidates(): Promise<{
  candidates: Candidate[];
  findWord: (word: string) => Promise<CandidateWord | undefined>;
  remove: () => void;
}> {
  const index = await buildFixtureIndex();
  const titles = readFileSync(DICTIONARY_FIXTURE, 'utf8')
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => (JSON.parse(line) as { word: string }).word);
  const queryEntries = localIndex(index);
  return {
    candidates: await findCandidates({ words: titles, infinitives: [] }, queryEntries),
    findWord: (word) => dictionaryWord(word, queryEntries),
    remove: index.remove,
  };
}

export function candidateFor(candidates: readonly Candidate[], english: string): Candidate {
  const found = candidates.find((candidate) => candidate.english === english);
  if (found === undefined) throw new Error(`The fixture has no candidate for ${english}`);
  return found;
}
