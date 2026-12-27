// `pnpm build-index`: indexes the dictionary the human downloaded into data/, for lookups.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildIndex } from '../src/build.ts';
import { DICTIONARY_PATHS } from '../src/paths.ts';

if (!existsSync(DICTIONARY_PATHS.source)) {
  console.error(
    `There is no dictionary at ${resolve(DICTIONARY_PATHS.source)}. The README says how to get it.`,
  );
  process.exit(1);
}

const started = performance.now();
const { entries, unreadableLines } = await buildIndex(DICTIONARY_PATHS);
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(`Indexed ${entries} entries into ${DICTIONARY_PATHS.index} in ${seconds}s.`);
if (unreadableLines > 0) {
  console.warn(
    `Skipped ${unreadableLines} lines that weren't Hebrew entries in the expected shape.`,
  );
}
