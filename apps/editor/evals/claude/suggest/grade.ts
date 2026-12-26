import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import type { Graded } from '../graded.ts';
import type { SuggestCase } from './cases.ts';

// Only the writing hint has a right answer to grade, and only in some cases.
function writingHintProblems(
  { request, writingHint: expected }: SuggestCase,
  writingHint: string | undefined,
): string[] {
  if (expected === 'blank' && writingHint !== undefined) {
    return [`UNWANTED ${request.word}: writing hint: ${writingHint}`];
  }
  if (expected === 'written' && writingHint === undefined) {
    return [`MISSED ${request.word}: writing hint`];
  }
  return [];
}

export function gradeSuggestions(
  suggestCase: SuggestCase,
  { examples = [], writingHint, readingHint }: Suggestions,
): Graded {
  const { request, homographs } = suggestCase;
  const lines = [
    `${request.word}:`,
    ...examples.map(({ hebrew, english }) => `  ${hebrew} | ${english}`),
    `  Writing hint: ${writingHint ?? '(none)'}`,
    ...(homographs.length === 0 ? [] : [`  Reading hint: ${readingHint ?? '(none)'}`]),
  ];
  return { problems: writingHintProblems(suggestCase, writingHint), lines };
}
