// Our `/api/anki/` endpoints: what each answers, and the browser's one way to call each.

import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { createAnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { toBase64 } from '#lib/api/base64.ts';
import { getJson, postJsonForReply } from '#lib/api/http.ts';
import type { Problem } from '#lib/problem.ts';

/** Anki's read actions, by name, answered by the add-on. */
export const readOnlyAnki = createAnkiReadClient((action, params) =>
  postJsonForReply('/api/anki/read', { action, params }),
);

export type AnkiSetup = {
  /** The note type's fields in Anki's order, or in `FIELD_NAMES`' order until Anki has them all. */
  fieldOrder: readonly string[];
  /** Whether the next add also makes the deck. */
  makesDeck: boolean;
  /** Whether the learner has ever added a word here. An imported deck's words don't count. */
  hasAddedWord: boolean;
  /** What stops a save to this Anki. The add-on refuses a word then, but only once the learner has
   * filled in the card. */
  problem?: Problem;
};

/** Whether Anki can take a word, as `setup_check.py` in the add-on decides. */
export function fetchAnkiSetup(): Promise<AnkiSetup> {
  return getJson('/api/anki/setup');
}

/** The card types the learner turned off for new words, which Anki's config keeps. */
export function fetchCardTypesOff(
  fetch: typeof globalThis.fetch,
): Promise<readonly OptionalCardType[]> {
  return getJson('/api/anki/card-types-off', fetch);
}

/** Turns a card type on or off for new words. */
export function turnCardType(cardType: OptionalCardType, on: boolean): Promise<void> {
  return postJsonForReply('/api/anki/card-types-off', { cardType, on });
}

/** A note as Anki holds it, with its fields keyed by Anki name. */
export type LoadedNote = { noteId: number; mod: number; fields: Record<string, string> };

/**
 * Writes `fields`, keyed by Anki field name, to the note as `held` loaded it, and answers with the
 * note as Anki now holds it. Of the cards the save makes, Anki suspends those of the types in
 * `suspend`. An `AddonError` with status 409 means the note changed in Anki since.
 */
export function saveNote(
  held: LoadedNote,
  fields: Record<string, string>,
  { suspend }: { suspend: readonly OptionalCardType[] },
): Promise<LoadedNote> {
  return postJsonForReply(`/api/anki/notes/${held.noteId}`, { fields, mod: held.mod, suspend });
}

/**
 * Adds a note with `fields`, keyed by Anki field name, and answers with it as Anki holds it.
 * Anki suspends its cards of the types in `suspend`. An `AddonError` with status 409 means Anki holds
 * a note with the same `Word`, which only `allowDuplicate` lets through.
 */
export function addNote(
  fields: Record<string, string>,
  { allowDuplicate, suspend }: { allowDuplicate: boolean; suspend: readonly OptionalCardType[] },
): Promise<LoadedNote> {
  return postJsonForReply('/api/anki/notes', { fields, allowDuplicate, suspend });
}

/** Stores a file in Anki's media folder, and answers with the name Anki used, not the one asked. */
export async function storeMedia(filename: string, blob: Blob): Promise<string> {
  const stored = await postJsonForReply<{ filename: string }>('/api/anki/media', {
    filename,
    data: await toBase64(blob),
  });
  return stored.filename;
}
