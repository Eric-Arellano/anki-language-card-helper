// Claude's suggestions for the fields the dictionary can't fill. Only the word, its meanings, its
// forms and its homographs' meanings go in the request.

import type { Suggestions, SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import {
  askForStructured,
  type ClaudeMessages,
  type StructuredRequest,
} from '@anki-hebrew/claude/client.ts';
import { z } from 'zod';
import { homographLines } from './homographs.ts';
import { REQUEST_SETTINGS } from './settings.ts';
import { examplesPrompt, examplesSchema, keptExamples } from './suggest-examples.ts';
import { keptReadingHint, readingHintPrompt, readingHintSchema } from './suggest-reading-hint.ts';
import { keptWritingHint, writingHintPrompt, writingHintSchema } from './suggest-writing-hint.ts';
import { verbMeaningLines } from './verb-prepositions.ts';

const answerSchema = z.object({ examples: examplesSchema, writingHint: writingHintSchema });
// Asked for only when there are homographs to tell apart, so Claude never invents one.
const answerWithReadingSchema = answerSchema.extend({ readingHint: readingHintSchema });

type Answer = z.infer<typeof answerSchema> & { readingHint?: string | null };

export function suggestPrompt(
  { word, pointed, partOfSpeech, meanings, forms }: SuggestRequest,
  homographs: readonly Homograph[],
): StructuredRequest<Answer> {
  const withReading = homographs.length > 0;
  const system = [
    'You help someone learning Modern Hebrew write flashcards for one word, by filling in ' +
      'fields they would otherwise write themselves. Each field comes with the help they see.',
    '- Write the Hebrew of today’s Israel, as a native speaker says it, and without niqqud.\n' +
      '- Use the word in the sense its meanings give.\n' +
      '- Write plain text, with no HTML and no line breaks.',
    examplesPrompt(partOfSpeech),
    writingHintPrompt(partOfSpeech),
    ...(withReading ? [readingHintPrompt(partOfSpeech)] : []),
  ].join('\n\n');

  const user = [
    `Word: ${word}`,
    ...(pointed.trim() === '' ? [] : [`With niqqud: ${pointed}`]),
    `Part of speech: ${partOfSpeech}`,
    partOfSpeech === 'verb'
      ? `Meanings, each with its preposition:\n${verbMeaningLines(meanings)}`
      : `Meanings:\n${meanings.map(({ english }) => `- ${english}`).join('\n')}`,
    ...(forms.length === 0
      ? []
      : [
          `Forms:\n${forms
            .map(({ label, form }) => (label === '' ? `- ${form}` : `- ${label}: ${form}`))
            .join('\n')}`,
        ]),
    ...(withReading ? [homographLines(homographs)] : []),
  ].join('\n');

  return { system, user, schema: withReading ? answerWithReadingSchema : answerSchema };
}

/** What of `answer` passes the guards, as each field's input holds it. */
export function toSuggestions(answer: Answer): Suggestions {
  const examples = keptExamples(answer.examples);
  const writingHint = keptWritingHint(answer.writingHint);
  const readingHint = keptReadingHint(answer.readingHint ?? null);
  return {
    ...(examples.length === 0 ? {} : { examples }),
    ...(writingHint === undefined ? {} : { writingHint }),
    ...(readingHint === undefined ? {} : { readingHint }),
  };
}

export async function suggest(
  request: SuggestRequest,
  homographs: readonly Homograph[],
  messages: ClaudeMessages,
): Promise<Suggestions> {
  return toSuggestions(
    await askForStructured(suggestPrompt(request, homographs), messages, REQUEST_SETTINGS),
  );
}
