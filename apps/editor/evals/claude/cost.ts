import type Anthropic from '@anthropic-ai/sdk';

// Claude Opus 5.6's price per token, for an estimate. Check it against Anthropic's pricing page.
const INPUT = 4 / 1e6;
const CACHE_WRITE = 5 / 1e6;
const CACHE_READ = 0.2 / 1e6;
const OUTPUT = 20 / 1e6;

/** What an answer cost the eval, in dollars, and what it would cost the app, which caches nothing. */
export function dollars(usage: Anthropic.Beta.BetaUsage): { paid: number; inApp: number } {
  const written = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  const output = usage.output_tokens * OUTPUT;
  return {
    paid: usage.input_tokens * INPUT + written * CACHE_WRITE + read * CACHE_READ + output,
    inApp: (usage.input_tokens + written + read) * INPUT + output,
  };
}
