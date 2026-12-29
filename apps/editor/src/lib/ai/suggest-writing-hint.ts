// The Writing hint of “Suggest with Claude”: what the prompt says of it, its part of the answer, and
// the guard on it.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import { z } from 'zod';
import { FIELD_HELP, guidanceText } from '#lib/field-help.ts';
import { LEARNER_LEVEL } from './learner-level.ts';
import { isPlainLine } from './plain-text.ts';

export const writingHintSchema = z.string().nullable();

// The card shows the hint right under the meanings, so one that restates them is only noise, and
// most words need none: the human found hints like “the everyday word for a friend, which also
// means boyfriend” for חבר, which says nothing its meanings didn't.
const RULES =
  '- The card shows this right under the meanings, to someone recalling the Hebrew from them, ' +
  'so it only helps when they could reasonably answer with a different word. Most words need ' +
  'none: answer null unless another Hebrew word that a learner around ' +
  `${LEARNER_LEVEL} knows is a natural answer for these same meanings, as לבקש is for ` +
  '“to ask”. A rare, formal, literary or biblical synonym doesn’t count, nor does a word for ' +
  'another gender or number of the same thing.\n' +
  '- Answer null too when the meanings already tell the two apart, as “car (colloquial)” ' +
  'does.\n' +
  '- Never restate, reword or summarize the meanings, and never explain the English word. Say ' +
  'only what sets this word apart from the other one, like who or what it is used for, or the ' +
  'situation: “a question, not a favor”. For מורה, meaning “teacher”, answer null, not “the ' +
  'everyday word for a teacher”.\n' +
  '- Keep it to a few words, in English, with no Hebrew.';

export function writingHintPrompt(partOfSpeech: PartOfSpeech): string {
  return `Writing hint: ${guidanceText(FIELD_HELP.writingHint[partOfSpeech])}\n${RULES}`;
}

/** The hint, trimmed, if it passes the guard. Hebrew in it would give the answer away. */
export function keptWritingHint(hint: string | null): string | undefined {
  return hint !== null && isPlainLine(hint) && !hasHebrewLetters(hint) ? hint.trim() : undefined;
}
