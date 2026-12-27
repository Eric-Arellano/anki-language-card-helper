// The note type's card templates and Styling as the repo records them, in `note-type/`. Anki is
// where they're edited, for its live preview; `pnpm snapshot-note-type` copies them here.
//
// Each file is a byte-exact copy of what Anki stores, so `biome.json` leaves the folder alone.
// `versions.json` keeps every hash a part has had, oldest first, so the add-on can tell a copy
// nobody touched since an older snapshot, which it updates, from one someone changed on purpose.
import { z } from 'zod';
import type { ActionResult } from './client.ts';

// Keyed by the file a part is snapshotted to, like `Reading.front.html`.
export type PartVersions = Readonly<Record<string, readonly string[]>>;

export const STYLING_FILE = 'styling.css';
export const VERSIONS_FILE = 'versions.json';

const TEMPLATE_FILE = /\.(?:front|back)\.html$/;

const partVersionsSchema = z.record(z.string(), z.array(z.string()));

/** Each part's file name and exact text: both sides of every card type, and the Styling. */
export function snapshotFiles(
  templates: ActionResult<'modelTemplates'>,
  css: string,
): Record<string, string> {
  const templateFiles = Object.entries(templates).flatMap(([cardType, { Front, Back }]) => {
    // A card type is named in Anki, so its name must not be able to reach outside the folder.
    if (/[/\\]/.test(cardType) || cardType.startsWith('.')) {
      throw new Error(`Can't snapshot the card type "${cardType}": its name isn't a file name.`);
    }
    return [
      [`${cardType}.front.html`, Front],
      [`${cardType}.back.html`, Back],
    ];
  });
  return Object.fromEntries([...templateFiles, [STYLING_FILE, css]]);
}

/**
 * The SHA-256 of a part, in hex. Line endings are normalized first, since Anki keeps whatever the
 * text was typed with. The add-on's `hash_part` in `set_up.py` must hash Anki's copy the same way.
 */
export async function hashPart(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text.replaceAll('\r\n', '\n'));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** `versions.json`'s text, or `{}` before the first snapshot writes it. */
export function parseVersions(text: string | undefined): PartVersions {
  return text === undefined ? {} : partVersionsSchema.parse(JSON.parse(text));
}

// A card type that no longer exists keeps its versions, which are history like any other.
export function recordVersions(
  previous: PartVersions,
  currentHashes: Readonly<Record<string, string>>,
): PartVersions {
  const merged = { ...previous };
  for (const [file, hash] of Object.entries(currentHashes)) {
    const known = merged[file] ?? [];
    if (!known.includes(hash)) merged[file] = [...known, hash];
  }
  // Sorted, so a second snapshot of the same templates rewrites the same bytes.
  return Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b, 'en')));
}

// Against the file here, not just the history: Anki still holds an earlier version until its
// card-type window is saved, and copying that back is a change the history alone can't see.
export type PartChange = 'unchanged' | 'new' | 'earlier';

export function compareParts(
  previous: PartVersions,
  ankiHashes: Readonly<Record<string, string>>,
  fileHashes: Readonly<Record<string, string>>,
): Record<string, PartChange> {
  return Object.fromEntries(
    Object.entries(ankiHashes).map(([file, hash]) => {
      if (fileHashes[file] === hash) return [file, 'unchanged'];
      return [file, previous[file]?.includes(hash) ? 'earlier' : 'new'];
    }),
  );
}

/** The template files in the folder that belong to a card type Anki no longer has. */
export function staleTemplateFiles(
  existingFiles: readonly string[],
  snapshot: Readonly<Record<string, string>>,
): string[] {
  return existingFiles.filter((file) => TEMPLATE_FILE.test(file) && !Object.hasOwn(snapshot, file));
}
