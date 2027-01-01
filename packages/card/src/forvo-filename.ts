import { toComparisonKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import type { RecordedForm } from './attachments.ts';

// Forvo names a download `pronunciation_he_<word>.mp3`, with `_` for each space, and a browser
// saving a name again adds ` (1)`. A download still in progress, `….mp3.crdownload`, never matches.
const FORVO_FILENAME = /^(pronunciation_he_(.+?))(?: \(\d+\))?\.mp3$/;

/** A pronunciation in Downloads, and the name to store it under, without a browser's ` (1)`. */
export type ForvoDownload = { filename: string; storeAs: string };

/** `filename` as a download of `word`, or `undefined` if it is anything else. */
export function forvoDownloadOf(filename: string, word: string): ForvoDownload | undefined {
  const [, stem, spelled] = FORVO_FILENAME.exec(filename) ?? [];
  if (stem === undefined || spelled === undefined) return undefined;
  // A few of Forvo's words are pointed, like `מָלוֹן`, and macOS may hand back either Unicode form.
  if (toComparisonKey(spelled.replaceAll('_', ' ')) !== toComparisonKey(word)) return undefined;
  return { filename, storeAs: `${stem}.mp3` };
}

/**
 * The form a Forvo download is named for, as `filename` spells it: the one of `spellings` it
 * matches. `undefined` for any other name, or when two forms share the spelling.
 */
export function recordedFormNamedBy(
  filename: string,
  spellings: readonly { form: RecordedForm; spelling: string }[],
): RecordedForm | undefined {
  const named = spellings.filter(({ spelling }) => forvoDownloadOf(filename, spelling));
  const [only, ...others] = named;
  return only !== undefined && others.length === 0 ? only.form : undefined;
}
