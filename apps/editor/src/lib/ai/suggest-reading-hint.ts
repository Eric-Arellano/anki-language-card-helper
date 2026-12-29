// The Reading hint of “Suggest with Claude”: what the prompt says of it, its part of the answer, and
// the guard on it.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { z } from 'zod';
import { FIELD_HELP, guidanceText } from '#lib/field-help.ts';
import { isUnpointedHebrew } from './plain-text.ts';

export const readingHintSchema = z.string().nullable();

export function readingHintPrompt(partOfSpeech: PartOfSpeech): string {
  return (
    `Reading hint: ${guidanceText(FIELD_HELP.readingHint[partOfSpeech])}\n` +
    'Write it in Hebrew, with no English, so it tells the word apart from the other ' +
    'words its spelling could be, which are listed with it. Answer null when you can’t.'
  );
}

/** The hint, trimmed, if it passes the guard. English in it would translate the word. */
export function keptReadingHint(hint: string | null): string | undefined {
  return hint !== null && isUnpointedHebrew(hint) ? hint.trim() : undefined;
}
