import { PARTS_OF_SPEECH, type PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { Attachment } from './attachments.ts';

export type TrickyFormText = { prompt: string; answer: string };

export type TrickyForm = TrickyFormText & {
  // Shown with the prompt, which may be only an image.
  images: Attachment[];
};

/** The note type has room for two. */
export type TrickyForms = [TrickyForm, TrickyForm];

export function blankTrickyForm(): TrickyForm {
  return { prompt: '', answer: '', images: [] };
}

// An adverb never changes form, so it has no unusual one to quiz.
export const PARTS_OF_SPEECH_WITH_TRICKY_FORMS = PARTS_OF_SPEECH.filter(
  (partOfSpeech) => partOfSpeech !== 'adverb',
);

export function takesTrickyForms(partOfSpeech: PartOfSpeech | undefined): boolean {
  return PARTS_OF_SPEECH_WITH_TRICKY_FORMS.some((each) => each === partOfSpeech);
}

/** How many of `trickyForms` are in use, counting a blank first one before a second in use. */
export function trickyFormsUsed(trickyForms: TrickyForms): number {
  return (
    trickyForms.findLastIndex(
      ({ prompt, answer, images }) =>
        prompt.trim() !== '' || answer.trim() !== '' || images.length > 0,
    ) + 1
  );
}
