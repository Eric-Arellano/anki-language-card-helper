// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { type CardDraft, emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { blankExample } from '@anki-hebrew/card/examples.ts';
import { draftFromNote } from '@anki-hebrew/card/note/from-note.ts';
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

function shown({
  examplesShown,
  trickyForms,
  trickyFormWaits,
  commentsShown,
}: ReturnType<typeof createOptionalFields>) {
  return { examplesShown, trickyForms, trickyFormWaits, commentsShown };
}

const NOTHING_SHOWN = {
  examplesShown: false,
  trickyForms: [],
  trickyFormWaits: true,
  commentsShown: false,
};
const HELD_SHOWN = {
  examplesShown: true,
  trickyForms: ['trickyForm1Prompt'],
  trickyFormWaits: true,
  commentsShown: true,
};

describe('createOptionalFields', () => {
  const kelev = draftFromNote(kelevNote({ Comments: 'Barks.', Examples: 'הכלב נובח.' }).fields);

  test('shows nothing for a blank word', () => {
    expect(shown(optionalFieldsOf(blankNoun()))).toEqual(NOTHING_SHOWN);
  });

  test('shows what the word holds', () => {
    expect(shown(optionalFieldsOf(kelev))).toEqual(HELD_SHOWN);
  });

  test('shows what Anki holds, though the restored draft emptied it', () => {
    expect(shown(optionalFieldsOf(blankNoun(), kelev))).toEqual(HELD_SHOWN);
  });

  test('shows a tricky form once an edit fills it, and keeps it once emptied', () => {
    const optionalFields = optionalFieldsOf(blankNoun());
    optionalFields.setEdit('trickyForm1Prompt', 'good tables');
    expect(optionalFields.trickyForms).toEqual(['trickyForm1Prompt']);
    optionalFields.setEdit('trickyForm1Prompt', '');
    expect(optionalFields.trickyForms).toEqual(['trickyForm1Prompt']);
  });

  test('shows the examples it adds, after those already there, and keeps them once emptied', () => {
    const draft = $state(blankNoun());
    const optionalFields = createOptionalFields({ draft, inAnki: undefined });
    const cookbook = { hebrew: 'ספר בישול', english: 'cookbook' };
    const newBook = { hebrew: 'ספר חדש.', english: 'A new book.' };
    optionalFields.addExamples([cookbook]);
    expect(draft.examples).toEqual([cookbook]);
    optionalFields.addExamples([newBook]);
    expect(draft.examples).toEqual([cookbook, newBook]);
    expect(optionalFields.examplesShown).toBe(true);
    draft.examples = [blankExample()];
    expect(optionalFields.examplesShown).toBe(true);
  });

  test('helps with the examples only once the learner opens them to write', async () => {
    const optionalFields = optionalFieldsOf(structuredClone(kelev));
    expect(optionalFields.examplesHelpShown).toBe(false);
    await optionalFields.showExamples();
    expect(optionalFields.examplesHelpShown).toBe(true);
    optionalFields.addExamples([{ hebrew: 'ספר בישול', english: 'cookbook' }]);
    expect(optionalFields.examplesHelpShown).toBe(false);
  });

  test('keeps the comments once emptied', () => {
    const optionalFields = optionalFieldsOf(structuredClone(kelev));
    optionalFields.setEdit('comments', '');
    expect(optionalFields.commentsShown).toBe(true);
  });
});
