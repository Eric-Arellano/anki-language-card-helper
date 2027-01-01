import type { RequestSettings } from '@anki-hebrew/claude/client.ts';

// Opus, because Hebrew is where models are weakest. Medium effort, since a wrong card costs the
// learner far more than the under half a cent it adds. In `evals/claude/`, Opus at low skipped
// thinking on most calls, broke the prompt's rules, such as how many examples to write, and gave
// verbs wrong prepositions, like a ל for “to speak to”.
// `fallbacks: 'default'` reruns a refused request on the model Anthropic picks for that kind of
// refusal, rather than one we would have to keep current.
// *Rejected: high, because in the eval it caught no mistake that medium missed.*
// *Rejected: caching the prompt, as the evals do, because it saves nothing on a single word, and the
// add-on's pass-through would have to allow a second shape of request.*
export const REQUEST_SETTINGS = {
  model: 'claude-opus-5-6',
  output_config: { effort: 'medium' },
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: 'default',
  max_tokens: 16000,
} as const satisfies RequestSettings;
