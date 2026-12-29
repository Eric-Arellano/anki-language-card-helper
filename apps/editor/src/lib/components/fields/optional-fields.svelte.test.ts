// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { type CardDraft, emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { draftFromNote } from '@anki-hebrew/card/from-note.ts';
import { describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import { createOptionalFields } from './optional-fields.svelte.ts';

function optionalFieldsOf(held: CardDraft, inAnki?: CardDraft) {
  const draft = $state(held);
  return createOptionalFields({ draft, inAnki });
}

function blankNoun(): CardDraft {
  const draft = emptyCardDraft();
  draft.inputs.partOfSpeech = 'noun';
  return draft;
}

function shown({ variants, variantWaits, commentsShown }: ReturnType<typeof createOptionalFields>) {
  return { variants, variantWaits, commentsShown };
}

const NOTHING_SHOWN = { variants: [], variantWaits: true, commentsShown: false };
const HELD_SHOWN = { variants: ['variant1Prompt'], variantWaits: true, commentsShown: true };

describe('createOptionalFields', () => {
  const kelev = draftFromNote(kelevNote({ Comments: 'Barks.' }).fields);

  test('shows nothing for a blank word', () => {
    expect(shown(optionalFieldsOf(blankNoun()))).toEqual(NOTHING_SHOWN);
  });

  test('shows what the word holds', () => {
    expect(shown(optionalFieldsOf(kelev))).toEqual(HELD_SHOWN);
  });

  test('shows what Anki holds, though the restored draft emptied it', () => {
    expect(shown(optionalFieldsOf(blankNoun(), kelev))).toEqual(HELD_SHOWN);
  });

  test('shows a variant once an edit fills it, and keeps it once emptied', () => {
    const optionalFields = optionalFieldsOf(blankNoun());
    optionalFields.setEdit('variant1Prompt', 'good tables');
    expect(optionalFields.variants).toEqual(['variant1Prompt']);
    optionalFields.setEdit('variant1Prompt', '');
    expect(optionalFields.variants).toEqual(['variant1Prompt']);
  });

  test('keeps the comments once emptied', () => {
    const optionalFields = optionalFieldsOf(structuredClone(kelev));
    optionalFields.setEdit('comments', '');
    expect(optionalFields.commentsShown).toBe(true);
  });
});
