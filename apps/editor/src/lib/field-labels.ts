import { type FieldKey, fieldKeyNamed } from '@anki-hebrew/anki/note-type.ts';

/** The editor's name for each field, wherever it names one, because Anki's names are terse. */
export const FIELD_LABELS: Readonly<Record<FieldKey, string>> = {
  word: 'Word, without niqqud',
  wordPointed: 'Word, with niqqud',
  meanings: 'Meanings',
  writingHint: 'Writing hint',
  readingHint: 'Reading hint',
  images: 'Images',
  audio: 'Audio',
  examples: 'Examples',
  comments: 'Comments',
  trickyForm1Prompt: 'Tricky form 1: English prompt',
  trickyForm1Answer: 'Tricky form 1: Hebrew answer, with niqqud',
  trickyForm2Prompt: 'Tricky form 2: English prompt',
  trickyForm2Answer: 'Tricky form 2: Hebrew answer, with niqqud',
  answer: 'Answer to type, without niqqud',
  answerPointed: 'Answer to type, with niqqud',
  partOfSpeech: 'Part of speech',
  gender: 'Gender',
  forms: 'Other forms',
  binyan: 'Binyan',
  root: 'Root',
};

/** The editor's name for the field Anki names `name`, or `name` itself for one not in `FIELDS`. */
export function fieldLabelNamed(name: string): string {
  const key = fieldKeyNamed(name);
  return key === undefined ? name : FIELD_LABELS[key];
}
