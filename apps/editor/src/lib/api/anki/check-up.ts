import { getJson, postJsonForReply } from '#lib/api/http.ts';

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
