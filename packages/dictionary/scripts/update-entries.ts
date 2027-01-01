// `pnpm entries:update`: writes what the lookup answers for the entries other packages' tests
// use, from the fixture dictionary.
import { mkdir, writeFile } from 'node:fs/promises';
import { lookUpRealEntries } from '../src/testing/look-up-real-entries.ts';

const file = new URL('../../../tests/fixtures/dictionary/entries.json', import.meta.url);

const entries = await lookUpRealEntries();
await mkdir(new URL('.', file), { recursive: true });
await writeFile(file, `${JSON.stringify(entries, null, 2)}\n`);
console.log(`Wrote ${entries.length} entries.`);
