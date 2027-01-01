// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import type { OtherNoteChange } from '@anki-hebrew/card/meanings/other-notes.ts';
import { NO_OTHER_WORDS } from '@anki-hebrew/card/meanings/other-words.ts';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { addNote } from '#lib/api/anki/notes.ts';
import { AddonError } from '#lib/api/http.ts';
import type { Naming } from '../meanings/deck-words.svelte.ts';
import { createSaving, FOUND_SINCE_REVIEW } from './saving.svelte.ts';

vi.mock('#lib/api/anki/notes.ts', () => ({ addNote: vi.fn(), saveNote: vi.fn() }));

const mechonitChange: OtherNoteChange = {
  noteId: 1751762491688,
  mod: 1,
  word: 'מְכוֹנִית',
  effect: { kind: 'startsNaming', word: 'רֶכֶב' },
  newMeaningsHtml: 'car (also רֶכֶב)',
};

function naming(...otherNoteChanges: OtherNoteChange[]): Naming {
  return { names: NO_OTHER_WORDS, otherNoteChanges };
}

/** The review of a new word, which shows `shown`, while the search under way finds `found`. */
function startReview({ shown, found }: { shown: Naming; found: Naming }) {
  const searchAgain = vi.fn();
  const saving = createSaving({
    word: () => ({ draft: emptyCardDraft(), attachments: [], fieldsWith: () => ({ Word: 'רכב' }) }),
    deckWords: () => ({ naming: shown, settledNaming: async () => found, searchAgain }),
    heldNote: () => undefined,
    cardTypesToSuspend: () => [],
    cardTypesToUnsuspend: () => [],
    isBlocked: () => false,
    claudeReady: () => true,
    check: { checking: undefined, outdated: false, ask: async () => {}, abandon: () => {} },
    onsaved: () => {},
    onloadagain: async () => {},
  });
  saving.review({ withClaude: false });
  return { saving, searchAgain };
}

beforeEach(() => {
  vi.mocked(addNote).mockReset().mockResolvedValue({ noteId: 1, mod: 1, fields: {} });
});

describe('createSaving', () => {
  test('changes the other words that the review showed, and then searches the deck again', async () => {
    const { saving, searchAgain } = startReview({
      shown: naming(mechonitChange),
      found: naming(mechonitChange),
    });
    await saving.confirm();
    expect(saving.status).toEqual({ kind: 'added' });
    expect(vi.mocked(addNote).mock.calls[0]?.[1].otherNotes).toEqual([
      { noteId: 1751762491688, mod: 1, meanings: 'car (also רֶכֶב)' },
    ]);
    expect(searchAgain).toHaveBeenCalledOnce();
  });

  test('goes back to the review for a word found only once it was confirmed', async () => {
    const { saving } = startReview({ shown: naming(), found: naming(mechonitChange) });
    await saving.confirm();
    expect(addNote).not.toHaveBeenCalled();
    expect(saving.status).toEqual({
      kind: 'reviewing',
      withClaude: false,
      reopenedBecause: FOUND_SINCE_REVIEW,
    });
  });

  test('sends nothing for a word that someone edited in Anki', async () => {
    const leftAlone = naming({ ...mechonitChange, newMeaningsHtml: undefined });
    const { saving } = startReview({ shown: naming(), found: leftAlone });
    await saving.confirm();
    expect(vi.mocked(addNote).mock.calls[0]?.[1].otherNotes).toEqual([]);
  });

  test('searches again, and goes back to the review, when another word changed in Anki', async () => {
    const message = 'Another word with the same English changed in Anki.';
    vi.mocked(addNote).mockRejectedValue(new AddonError({ message }, 412));
    const { saving, searchAgain } = startReview({
      shown: naming(mechonitChange),
      found: naming(mechonitChange),
    });
    await saving.confirm();
    expect(searchAgain).toHaveBeenCalledOnce();
    expect(saving.status).toEqual({
      kind: 'reviewing',
      withClaude: false,
      reopenedBecause: message,
    });
  });
});
