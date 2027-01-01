// The cards Anki holds for the word being edited, read again after each save.

import { fetchHeldCards, type HeldCards, type LoadedNote } from '#lib/api/anki/notes.ts';

export function createHeldCards(heldNote: () => LoadedNote | undefined) {
  let read: { note: LoadedNote; cards: HeldCards } | undefined = $state.raw();

  async function readCards(note: LoadedNote) {
    try {
      const cards = await fetchHeldCards(note.noteId);
      if (note === heldNote()) read = { note, cards };
    } catch (error) {
      // The word can still be saved without them.
      console.error(error);
    }
  }

  $effect(() => {
    const note = heldNote();
    if (note !== undefined) readCards(note);
  });

  return {
    /** `undefined` for a new word, and until Anki answers. */
    get current(): HeldCards | undefined {
      return read !== undefined && read.note === heldNote() ? read.cards : undefined;
    },
  };
}
