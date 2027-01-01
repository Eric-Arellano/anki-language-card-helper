// Which of the fields that most words leave blank show: the examples, each tricky form and the
// comments wait behind a button. Whatever writes into one shows it for good: a held note, typing, or the plural hint.
// Emptying it again never pulls a field out from under the cursor.

import { type FieldKey, TRICKY_FORM_FIELDS } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { type Example, isBlankExample } from '@anki-hebrew/card/examples.ts';
import {
  type TrickyForm,
  takesTrickyForms,
  trickyFormsUsed,
} from '@anki-hebrew/card/tricky-forms.ts';
import { tick } from 'svelte';
import { inputId } from '#lib/input-ids.ts';

export type OptionalFields = ReturnType<typeof createOptionalFields>;

/** The optional fields of `draft`, which must be a state proxy, since filling one in writes there. */
export function createOptionalFields({
  draft,
  inAnki,
}: {
  draft: CardDraft;
  // The opened note's own draft. A field that Anki holds shows even where the restored draft emptied
  // it, so the learner sees what a save would remove.
  inAnki: CardDraft | undefined;
}) {
  const atStart = inAnki === undefined ? [draft] : [draft, inAnki];
  let trickyFormsShown = $state(
    Math.max(...atStart.map(({ trickyForms }) => trickyFormsUsed(trickyForms))),
  );
  let examplesShown = $state(atStart.some(({ examples }) => !examples.every(isBlankExample)));
  // Only for a learner who is about to write: examples that are already written need no help.
  let examplesHelpShown = $state(false);
  let commentsShown = $state(atStart.some(({ edits }) => (edits.comments ?? '').trim() !== ''));

  const usableTrickyForms = $derived(
    takesTrickyForms(draft.inputs.partOfSpeech) ? draft.trickyForms.length : 0,
  );

  return {
    get examplesShown(): boolean {
      return examplesShown;
    },

    get examplesHelpShown(): boolean {
      return examplesHelpShown;
    },

    /** How many tricky forms show, the first before the second. */
    get trickyFormsShown(): number {
      return Math.min(trickyFormsShown, usableTrickyForms);
    },

    get trickyFormWaits(): boolean {
      return trickyFormsShown < usableTrickyForms;
    },

    get commentsShown(): boolean {
      return commentsShown;
    },

    /** Shows the examples for the learner to write, and moves to the first. */
    async showExamples(): Promise<void> {
      examplesShown = true;
      examplesHelpShown = true;
      await focusField('examples');
    },

    /** Shows `examples` after those already written. */
    addExamples(examples: readonly Example[]): void {
      draft.examples = [...draft.examples.filter((each) => !isBlankExample(each)), ...examples];
      examplesShown = true;
      examplesHelpShown = false;
    },

    /** Shows the next tricky form, and moves to it. */
    async showTrickyForm(): Promise<void> {
      const next = TRICKY_FORM_FIELDS[trickyFormsShown];
      if (next === undefined) return;
      trickyFormsShown += 1;
      await focusField(next.prompt);
    },

    /** Shows the comments, and moves to them. */
    async showComments(): Promise<void> {
      commentsShown = true;
      await focusField('comments');
    },

    /** Writes `text` into `trickyForm`, one of the draft's, and shows it. */
    fillTrickyForm(trickyForm: TrickyForm, text: Pick<TrickyForm, 'prompt' | 'answer'>): void {
      Object.assign(trickyForm, text);
      trickyFormsShown = Math.max(trickyFormsShown, trickyFormsUsed(draft.trickyForms));
    },
  };
}

async function focusField(field: FieldKey) {
  await tick();
  const element = document.getElementById(inputId(field));
  // The examples are a group of inputs.
  const target = element instanceof HTMLFieldSetElement ? element.querySelector('input') : element;
  target?.focus();
}
