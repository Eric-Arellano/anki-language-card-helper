// The word in progress, which the add-on keeps through a full sync, quitting Anki or a crash. Only the
// page inside Anki asks for it: under `pnpm sandbox`, a word lasts as long as its browser tab.

import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { EntryPick } from '@anki-hebrew/card/entry-pick.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import { fromBase64, toBase64 } from '#lib/api/base64.ts';
import { isInsideAnki } from '#lib/api/bridge.ts';
import { getJson, postJsonForReply } from '#lib/api/http.ts';
import { version } from '$app/env';

/** Everything the editor needs to go on with a word. */
export type WordInProgress = {
  /** The note as Anki last answered with it, or `undefined` for one not added yet. */
  note: LoadedNote | undefined;
  draft: CardDraft;
  picked: EntryPick | undefined;
};

// `version` is the editor build's. Another build's draft may have a shape this one can't show, so
// it is dropped.
type KeptWord = { version: string; word: unknown };

const DRAFT_PATH = '/api/draft';
// Long enough that typing a word writes once, not once a letter.
const TYPING_PAUSE_MS = 300;

/** The word the last window left unfinished, or `undefined` when there is none to go on with. */
export async function fetchWordInProgress(): Promise<WordInProgress | undefined> {
  if (!isInsideAnki()) return undefined;
  try {
    const kept = await getJson<KeptWord | null>(DRAFT_PATH);
    return kept?.version === version ? (decodeBlobs(kept.word) as WordInProgress) : undefined;
  } catch (error) {
    // A new word can still be made without it.
    console.error(error);
    return undefined;
  }
}

/**
 * Has the add-on keep `word` in place of the last one once typing pauses, or drop the last one at once
 * when it is `undefined`. Calling what this returns stops a write that hasn't been sent.
 */
export function keepWordInProgress(word: WordInProgress | undefined): () => void {
  let superseded = false;

  async function send() {
    try {
      const kept = word && { version, word: await encodeBlobs(word) };
      // Reading the files takes a moment, in which the word may have been added.
      if (!superseded) await postJsonForReply(DRAFT_PATH, kept ?? null);
    } catch (error) {
      // The learner can go on with the word all the same.
      console.error(error);
    }
  }

  if (!isInsideAnki()) return () => {};
  const timer = setTimeout(send, word === undefined ? 0 : TYPING_PAUSE_MS);
  return () => {
    superseded = true;
    clearTimeout(timer);
  };
}

type EncodedBlob = { blobType: string; base64: string };

function isEncodedBlob(value: object): value is EncodedBlob {
  return 'blobType' in value && 'base64' in value;
}

// An attachment's bytes are a `Blob` wherever the draft holds one, which JSON can't carry.
async function encodeBlobs(value: unknown): Promise<unknown> {
  if (value instanceof Blob) {
    return { blobType: value.type, base64: await toBase64(value) } satisfies EncodedBlob;
  }
  if (Array.isArray(value)) return Promise.all(value.map(encodeBlobs));
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).map(async ([key, each]) => [key, await encodeBlobs(each)]);
  return Object.fromEntries(await Promise.all(entries));
}

function decodeBlobs(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decodeBlobs);
  if (typeof value !== 'object' || value === null) return value;
  if (isEncodedBlob(value)) return fromBase64(value.base64, value.blobType);
  return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, decodeBlobs(each)]));
}
