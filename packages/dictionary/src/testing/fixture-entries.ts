import { readFileSync } from 'node:fs';
import { readEntry, type SourceEntry } from '../source.ts';
import { DICTIONARY_FIXTURE } from './dictionary-index.ts';

type FixtureLine = { word: string; pos: string };

const lines = readFileSync(DICTIONARY_FIXTURE, 'utf8')
  .split('\n')
  .filter((line) => line !== '')
  .map((line) => JSON.parse(line) as FixtureLine);

/** Every line of the fixture dictionary titled `word`, in its order. */
export function fixtureLines(word: string): FixtureLine[] {
  const found = lines.filter((line) => line.word === word);
  if (found.length === 0) throw new Error(`The fixture has no ${word}`);
  return found;
}

export function readFixtureLine(line: FixtureLine): SourceEntry {
  const read = readEntry(line);
  if (read === undefined) throw new Error(`Couldn't read the ${line.pos} ${line.word}`);
  return read;
}
