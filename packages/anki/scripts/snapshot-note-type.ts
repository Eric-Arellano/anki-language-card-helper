// `pnpm snapshot-note-type`: copies the note type's card templates and Styling from Anki into
// `src/note-type/`, to commit. It only reads Anki.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { AnkiError, createAnkiClient } from '../src/client.ts';
import { NOTE_TYPE } from '../src/note-type.ts';
import {
  compareParts,
  hashPart,
  type PartChange,
  parseVersions,
  recordVersions,
  STYLING_FILE,
  snapshotFiles,
  staleTemplateFiles,
  VERSIONS_FILE,
} from '../src/note-type-snapshot.ts';

const anki = createAnkiClient('http://127.0.0.1:8765');
const folder = new URL('../src/note-type/', import.meta.url);
const versionsUrl = new URL(VERSIONS_FILE, folder);

async function readIfExists(url: URL): Promise<string | undefined> {
  try {
    return await readFile(url, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function hashFiles(files: [string, string][]): Promise<Record<string, string>> {
  return Object.fromEntries(
    await Promise.all(files.map(async ([file, text]) => [file, await hashPart(text)] as const)),
  );
}

function filesWith(changes: [string, PartChange][], change: PartChange): string[] {
  return changes.filter(([, c]) => c === change).map(([file]) => file);
}

const [templates, { css }] = await Promise.all([
  anki('modelTemplates', { modelName: NOTE_TYPE }),
  anki('modelStyling', { modelName: NOTE_TYPE }),
]).catch((error: unknown) => {
  if (!(error instanceof AnkiError)) throw error;
  console.error(error.message);
  process.exit(1);
});
const snapshot = snapshotFiles(templates, css);
const hashes = await hashFiles(Object.entries(snapshot));
const onDisk = await Promise.all(
  Object.keys(snapshot).map(async (file) => [file, await readIfExists(new URL(file, folder))]),
);
const fileHashes = await hashFiles(
  onDisk.filter((entry): entry is [string, string] => entry[1] !== undefined),
);
const previous = parseVersions(await readIfExists(versionsUrl));
const changes = Object.entries(compareParts(previous, hashes, fileHashes));
const newer = filesWith(changes, 'new');
const earlier = filesWith(changes, 'earlier');

await mkdir(folder, { recursive: true });
const stale = staleTemplateFiles(await readdir(folder), snapshot);
await Promise.all([
  ...Object.entries(snapshot).map(([file, text]) => writeFile(new URL(file, folder), text)),
  ...stale.map((file) => rm(new URL(file, folder))),
  writeFile(versionsUrl, `${JSON.stringify(recordVersions(previous, hashes), null, 2)}\n`),
]);

console.log(
  `Snapshotted ${Object.keys(templates).length} card types and ${STYLING_FILE} from "${NOTE_TYPE}".`,
);
if (newer.length === 0 && earlier.length === 0)
  console.log('Nothing changed since the last snapshot.');
if (newer.length > 0) console.log(`New versions: ${newer.join(', ')}.`);
if (earlier.length > 0) {
  console.log(
    `Back to an earlier version: ${earlier.join(', ')}. ` +
      'If you edited these in Anki, click Save in its card types window and snapshot again.',
  );
}
if (stale.length > 0) console.log(`Removed: ${stale.join(', ')}.`);
