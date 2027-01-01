import {
  type FieldKey,
  TRICKY_FORM_ANSWERS,
  type TrickyFormPrompt,
} from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from './draft.ts';

/** Each tricky form by its prompt, the first before the second. */
export const TRICKY_FORM_PROMPTS = Object.keys(TRICKY_FORM_ANSWERS) as TrickyFormPrompt[];

export function trickyFormFields(prompt: TrickyFormPrompt): FieldKey[] {
  return [prompt, TRICKY_FORM_ANSWERS[prompt]];
}

/** How many tricky forms `draft` uses, counting a blank first one before a second in use. */
export function trickyFormsUsed({ edits, media }: Pick<CardDraft, 'edits' | 'media'>): number {
  return (
    TRICKY_FORM_PROMPTS.findLastIndex(
      (prompt) =>
        trickyFormFields(prompt).some((field) => (edits[field] ?? '').trim() !== '') ||
        media.promptImages[prompt].length > 0,
    ) + 1
  );
}
