// Our `/api/anki/` endpoints: what each answers, and the browser's one way to call each.

import type { CardType, OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { createAnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { toBase64 } from '#lib/api/base64.ts';
import { getJson, postJsonForReply } from '#lib/api/http.ts';
import type { Problem } from '#lib/problem.ts';

/** Anki's read actions, by name, answered by the add-on. */
export const readOnlyAnki = createAnkiReadClient((action, params) =>
  postJsonForReply('/api/anki/read', { action, params }),
);

export type AnkiSetup = {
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

/** How many cards of a type are on, and so could be turned off, and how many could be turned on. The
 * last leaves out a card Anki suspended itself, because the learner kept failing it. */
export type CardCounts = { on: number; off: number };

export type CardsInDeck = Record<OptionalCardType, CardCounts>;

/** Counts the cards already in the deck. */
export function fetchCardsInDeck(): Promise<CardsInDeck> {
  return getJson('/api/anki/cards-in-deck');
}

/** Turns every card of a type on or off, and answers with the new counts. */
export function turnCardsInDeck(cardType: OptionalCardType, on: boolean): Promise<CardsInDeck> {
  return postJsonForReply('/api/anki/cards-in-deck', { cardType, on });
}

/** The most cards Anki shows in a day: new ones, and ones the learner has studied before. */
export type DailyLimits = { newCards: number; reviews: number };

/** How long the learner may choose to study each day, and which choice Anki follows. */
export type StudyTime = {
  choices: readonly ({ minutes: number } & DailyLimits)[];
  inUse:
    | { kind: 'choice'; minutes: number }
    // Limits in Anki that match no choice.
    | ({ kind: 'ownNumbers' } & DailyLimits);
};

/** Reads the study time from Anki, or answers `null` before there is a deck to study. */
export function fetchStudyTime(): Promise<StudyTime | null> {
  return getJson('/api/anki/study-time');
}

/** Has Anki follow one of the choices. */
export function chooseStudyTime(minutes: number): Promise<void> {
  return postJsonForReply('/api/anki/study-time', { minutes });
}

/** What about the rest of Anki doesn't suit the learner's cards, as `check_up.py` in the add-on finds. */
export type CheckUp = {
  /** Whether FSRS is off, and not because the learner chose that. */
  fsrsIsOff: boolean;
  /** Our decks that have Anki's “Default” options, by the names in Anki's list of decks. */
  decksOnDefault: readonly string[];
  /** Words that the card helper can't find, by the note type that holds them. */
  wordsApart: readonly { noteType: string; words: number }[];
};

export type Fix = 'fsrs' | 'deckOptions';

/** Checks the rest of Anki, or answers `null` while there is nothing to check. */
export function fetchCheckUp(): Promise<CheckUp | null> {
  return getJson('/api/anki/check-up');
}

/** Fixes one problem in Anki, and answers with what is left. */
export function fixInAnki(fix: Fix): Promise<CheckUp | null> {
  return postJsonForReply('/api/anki/check-up', { fix });
}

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

/** Stores a file in Anki's media folder, and answers with the name Anki used, not the one asked. */
export async function storeMedia(filename: string, blob: Blob): Promise<string> {
  const stored = await postJsonForReply<{ filename: string }>('/api/anki/media', {
    filename,
    data: await toBase64(blob),
  });
  return stored.filename;
}
