import type { Suggestions, SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Graded } from '../graded.ts';

// No example is the one right answer, so there is never a problem to name.
export function gradeSuggestions({ word }: SuggestRequest, { examples = [] }: Suggestions): Graded {
  return {
    problems: [],
    lines: [`${word}:`, ...examples.map(({ hebrew, english }) => `  ${hebrew} | ${english}`)],
  };
}
