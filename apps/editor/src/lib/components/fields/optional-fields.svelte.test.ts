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
  trickyFormsShown,
  trickyFormWaits,
  commentsShown,
}: ReturnType<typeof createOptionalFields>) {
  return { examplesShown, trickyFormsShown, trickyFormWaits, commentsShown };
}

const NOTHING_SHOWN = {
  examplesShown: false,
  trickyFormsShown: 0,
  trickyFormWaits: true,
  commentsShown: false,
};
const HELD_SHOWN = {
  examplesShown: true,
  trickyFormsShown: 1,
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

  test('shows a tricky form once it is filled in, and keeps it once emptied', () => {
    const draft = $state(blankNoun());
    const optionalFields = createOptionalFields({ draft, inAnki: undefined });
    const [trickyForm] = draft.trickyForms;
    optionalFields.fillTrickyForm(trickyForm, { prompt: 'good tables', answer: '' });
    expect(draft.trickyForms[0].prompt).toBe('good tables');
    expect(optionalFields.trickyFormsShown).toBe(1);
    trickyForm.prompt = '';
    expect(optionalFields.trickyFormsShown).toBe(1);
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
    const draft = $state(structuredClone(kelev));
    const optionalFields = createOptionalFields({ draft, inAnki: undefined });
    draft.edits.comments = '';
    expect(optionalFields.commentsShown).toBe(true);
  });
});
