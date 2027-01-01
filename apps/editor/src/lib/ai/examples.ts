// The examples Claude writes. Only the word, its meanings, its forms and its examples go in the
// request.

import type { ExamplesRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import {
  askForStructured,
  type ClaudeMessages,
  type StructuredRequest,
} from '@anki-hebrew/claude/client.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { z } from 'zod';
import { examplesRules, examplesSchema, keptExamples } from './examples-prompt.ts';
import { REQUEST_SETTINGS } from './settings.ts';
import { verbMeaningLines } from './verb-prepositions.ts';

const answerSchema = z.object({ examples: examplesSchema });

type Answer = z.infer<typeof answerSchema>;

// The rules for a card with none ask for an example of each meaning, which the card may already have.
const ADDING_EXAMPLES =
  'The card already has examples, and yours go after them. Write one for each meaning that none of ' +
  'them shows. If they show every meaning, write one or two that use the word another common way. ' +
  'Never repeat or reword one of theirs.';

export function examplesPrompt({
  word,
  wordPointed,
  partOfSpeech,
  meanings,
  forms,
  examples,
}: ExamplesRequest): StructuredRequest<Answer> {
  const system = [
    'You help someone learning Modern Hebrew write flashcards for one word, by writing the ' +
      'examples they would otherwise write themselves. The help they see comes with them.',
    '- Write the Hebrew of today’s Israel, as a native speaker says it, and without niqqud.\n' +
      '- Use the word in the sense its meanings give.\n' +
      '- Write plain text, with no HTML and no line breaks.',
    examplesRules(partOfSpeech),
    ...(examples.length === 0 ? [] : [ADDING_EXAMPLES]),
  ].join('\n\n');

  const user = [
    `Word: ${word}`,
    ...(wordPointed.trim() === '' ? [] : [`With niqqud: ${wordPointed}`]),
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
    ...(examples.length === 0
      ? []
      : [
          `Examples already on the card:\n${examples
            .map(({ hebrew, english }) => `- ${hebrew} | ${english}`)
            .join('\n')}`,
        ]),
  ].join('\n');

  return { system, user, schema: answerSchema };
}

/** What of `answer` passes the guards and isn't on the card already, as the examples' inputs hold it. */
export function toExamples(answer: Answer, asked: ExamplesRequest): Example[] {
  return keptExamples(answer.examples).filter(
    ({ hebrew }) => !asked.examples.some((held) => isSamePointedText(held.hebrew, hebrew)),
  );
}

export async function writeExamples(
  request: ExamplesRequest,
  messages: ClaudeMessages,
): Promise<Example[]> {
  const answer = await askForStructured(examplesPrompt(request), messages, REQUEST_SETTINGS);
  return toExamples(answer, request);
}
