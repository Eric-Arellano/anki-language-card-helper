import { readFileSync } from 'node:fs';
import { FREQUENT_SPELLINGS } from './paths.ts';

/** The most frequent first. */
export function frequentSpellings(): string[] {
  return readFileSync(FREQUENT_SPELLINGS, 'utf8')
    .split('\n')
    .flatMap((line) => line.split(' ')[0] || []);
}
