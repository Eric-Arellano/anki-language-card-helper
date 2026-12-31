// Which of the fields that most words leave blank show: the examples, each variant and the
// comments wait behind a button. Whatever writes into one shows it for good: a held note, typing, or the plural hint.
// Emptying it again never pulls a field out from under the cursor.

import type { FieldKey, VariantPrompt } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { type Example, isBlankExample } from '@anki-hebrew/card/examples.ts';
import { fieldsShownFor } from '@anki-hebrew/card/shown-fields.ts';
import { VARIANT_PROMPTS, variantsUsed } from '@anki-hebrew/card/variants.ts';
import { tick } from 'svelte';
import { inputId } from '#lib/input-ids.ts';

export type OptionalFields = ReturnType<typeof createOptionalFields>;

/** The optional fields of `draft`, which must be a state proxy, since `setEdit` writes into it. */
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
  let variantsShown = $state(Math.max(...atStart.map(variantsUsed)));
  let examplesShown = $state(atStart.some(({ examples }) => !examples.every(isBlankExample)));
  // Only for a learner who is about to write: examples that are already written need no help.
  let examplesHelpShown = $state(false);
  let commentsShown = $state(atStart.some(({ edits }) => (edits.comments ?? '').trim() !== ''));

  const usableVariants = $derived.by(() => {
    const fields: readonly FieldKey[] = fieldsShownFor(draft.inputs.partOfSpeech);
    return VARIANT_PROMPTS.filter((prompt) => fields.includes(prompt));
  });

  return {
    get examplesShown(): boolean {
      return examplesShown;
    },

    get examplesHelpShown(): boolean {
      return examplesHelpShown;
    },

    /** The prompt of each variant that shows. */
    get variants(): VariantPrompt[] {
      return usableVariants.slice(0, variantsShown);
    },

    get variantWaits(): boolean {
      return variantsShown < usableVariants.length;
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

    /** Shows the next variant, and moves to it. */
    async showVariant(): Promise<void> {
      const prompt = usableVariants[variantsShown];
      if (prompt === undefined) return;
      variantsShown += 1;
      await focusField(prompt);
    },

    /** Shows the comments, and moves to them. */
    async showComments(): Promise<void> {
      commentsShown = true;
      await focusField('comments');
    },

    /** Writes any field's text. Every edit goes through here, so that filling a variant shows it. */
    setEdit(field: FieldKey, value: string): void {
      draft.edits[field] = value;
      variantsShown = Math.max(variantsShown, variantsUsed(draft));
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
