// `pnpm hebrew-splits:find-candidates`: lists the English that common Hebrew words share, for
// `ask-claude.ts` to ask about. It is free, and the same dictionary always gives the same file.

import { existsSync, writeFileSync } from 'node:fs';
import { buildIndex } from '@anki-hebrew/dictionary/build.ts';
import { DICTIONARY_PATHS } from '@anki-hebrew/dictionary/paths.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import { findCandidates } from './candidates.ts';
import { frequentSpellings } from './frequent-spellings.ts';
import { CANDIDATES, FREQUENT_SPELLINGS } from './paths.ts';

// About what a learner meets in a few years.
const COMMON = 5000;
// An infinitive is one of a verb's many forms, so a verb as common as those words has a rarer one.
const COMMON_INFINITIVES = 15_000;

for (const needed of [DICTIONARY_PATHS.source, FREQUENT_SPELLINGS]) {
  if (!existsSync(needed)) {
    console.error(`There is no ${needed}. The README says how to get it.`);
    process.exit(1);
  }
}

await buildIndex(DICTIONARY_PATHS);
const spellings = frequentSpellings();
const candidates = await findCandidates(
  { words: spellings.slice(0, COMMON), infinitives: spellings.slice(COMMON, COMMON_INFINITIVES) },
  localIndex(DICTIONARY_PATHS),
);
writeFileSync(CANDIDATES, `${JSON.stringify(candidates, null, 2)}\n`);
console.log(`Wrote ${candidates.length} candidates to ${CANDIDATES}.`);
