import { hasInfinitive } from '@anki-hebrew/hebrew/binyan.ts';
import type { CardInputsDraft, RequiredInput } from './inputs.ts';

/** How the editor's messages name each required input, before a part of speech names the word's. */
export const INPUT_NAMES: Readonly<Record<RequiredInput, string>> = {
  word: 'Hebrew word without niqqud',
  meanings: 'English meaning',
  partOfSpeech: 'part of speech',
  gender: 'gender',
  wordPointed: 'Hebrew word with niqqud',
  pastUnpointed: 'past for “he” without niqqud',
  binyan: 'binyan',
  root: 'root',
};

type Niqqud = 'with' | 'without';

function wordForm({ partOfSpeech, verb }: Pick<CardInputsDraft, 'partOfSpeech' | 'verb'>): string {
  if (partOfSpeech === 'verb') return hasInfinitive(verb.binyan) ? 'infinitive' : 'past for “he”';
  if (partOfSpeech === 'adjective') return 'masculine singular';
  return 'Hebrew word';
}

/** The label on one of the word's own inputs, which names the form `draft` is learned by. */
export function wordLabel(
  draft: Pick<CardInputsDraft, 'partOfSpeech' | 'verb'>,
  niqqud: Niqqud,
): string {
  const form = wordForm(draft);
  return `${form.charAt(0).toUpperCase()}${form.slice(1)}, ${niqqud} niqqud`;
}

/** How the editor's messages name each required input of `draft`, as its label does. */
export function inputName(input: RequiredInput, draft: CardInputsDraft): string {
  if (input === 'word') return `${wordForm(draft)} without niqqud`;
  if (input === 'wordPointed') return `${wordForm(draft)} with niqqud`;
  return INPUT_NAMES[input];
}
