import type { CardType, OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { getJson, postJsonForReply } from '#lib/api/http.ts';

/** A note as Anki holds it, with its fields keyed by Anki name. */
export type LoadedNote = { noteId: number; mod: number; fields: Record<string, string> };

/** Another word to change along with the one added or saved. `mod` is the note's when it was found. */
export type OtherNote = { noteId: number; mod: number; meanings: string };

/** The cards a word has in Anki, and whether each is on, which Anki calls not suspended. */
export type HeldCards = Partial<Record<CardType, boolean>>;

/** Reads the cards of a word that Anki holds. */
export function fetchHeldCards(noteId: number): Promise<HeldCards> {
  return getJson(`/api/anki/notes/${noteId}/cards`);
}

/** What a request that adds or saves a word also changes. An `AddonError` with status 412 means one
 * of `otherNotes` changed in Anki since it was found, so Anki wrote nothing. */
type WithTheWord = {
  cardTypesToSuspend: readonly OptionalCardType[];
  otherNotes: readonly OtherNote[];
};

/**
 * Writes `fields`, keyed by Anki field name, to the note as `held` loaded it, and answers with the
 * note as Anki now holds it. Anki suspends the note's cards of the types in `cardTypesToSuspend`, and
 * brings back those in `cardTypesToUnsuspend`. An `AddonError` with status 409 means the note changed
 * in Anki since.
 */
export function saveNote(
  held: LoadedNote,
  fields: Record<string, string>,
  {
    cardTypesToSuspend,
    cardTypesToUnsuspend,
    otherNotes,
  }: WithTheWord & { cardTypesToUnsuspend: readonly OptionalCardType[] },
): Promise<LoadedNote> {
  return postJsonForReply(`/api/anki/notes/${held.noteId}`, {
    fields,
    mod: held.mod,
    cardTypesToSuspend,
    cardTypesToUnsuspend,
    otherNotes,
  });
}

/**
 * Adds a note with `fields`, keyed by Anki field name, and answers with it as Anki holds it.
 * Anki suspends its cards of the types in `cardTypesToSuspend`. An `AddonError` with status 409 means
 * Anki holds a note with the same `Word`, which only `allowDuplicate` lets through.
 */
export function addNote(
  fields: Record<string, string>,
  { allowDuplicate, cardTypesToSuspend, otherNotes }: WithTheWord & { allowDuplicate: boolean },
): Promise<LoadedNote> {
  return postJsonForReply('/api/anki/notes', {
    fields,
    allowDuplicate,
    cardTypesToSuspend,
    otherNotes,
  });
}
