import type { ChangedFeminine } from '@anki-hebrew/hebrew/feminine.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { IrregularPlural } from '@anki-hebrew/hebrew/plural.ts';
import type { Attachment } from './attachments.ts';

export type TrickyFormText = { prompt: string; answer: string };

export type TrickyForm = TrickyFormText & {
  // Shown with the prompt, which may be only an image.
  images: Attachment[];
};

/** A form of the word that the app found, for the learner to add a card for or not. */
export type TrickyFormOffer = {
  // As its source points it, like `שֻׁלְחָנוֹת`.
  form: string;
  reason: TrickyFormReason;
  // The English the card would show, like `good tables`, or blank where the app can't write it.
  prompt: string;
  // The Hebrew it would ask for, which holds `form`, like `שֻׁלְחָנוֹת טוֹבִים`.
  answer: string;
};

/** Why a form is hard to guess. */
export type TrickyFormReason =
  // `singular` is the word, or the feminine the plural belongs to.
  { kind: IrregularPlural; singular: string } | { kind: ChangedFeminine; masculine: string };

/** The note type has room for two. */
export type TrickyForms = [TrickyForm, TrickyForm];

export function blankTrickyForm(): TrickyForm {
  return { prompt: '', answer: '', images: [] };
}

// An adverb never changes form, so it has no unusual one to quiz.
export function takesTrickyForms(partOfSpeech: PartOfSpeech | undefined): boolean {
  return partOfSpeech !== undefined && partOfSpeech !== 'adverb';
}

export function isBlankTrickyForm({ prompt, answer, images }: TrickyForm): boolean {
  return prompt.trim() === '' && answer.trim() === '' && images.length === 0;
}

/** Whether Anki makes a card for it. An image can stand in for the English. */
export function makesCard({ prompt, answer, images }: TrickyForm): boolean {
  return answer.trim() !== '' && (prompt.trim() !== '' || images.length > 0);
}
