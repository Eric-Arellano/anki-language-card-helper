import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import type Anthropic from '@anthropic-ai/sdk';

/** `request`, with its system prompt marked as cached for `ttl`. */
export function withCachedSystem(
  request: Anthropic.Beta.MessageCreateParamsNonStreaming,
  ttl?: '1h',
): Anthropic.Beta.MessageCreateParamsNonStreaming {
  if (typeof request.system !== 'string') return request;
  const cache_control = { type: 'ephemeral' as const, ...(ttl && { ttl }) };
  return { ...request, system: [{ type: 'text', text: request.system, cache_control }] };
}

/**
 * `claude`, with each system prompt cached, since an eval sends one dozens of times. A prompt can be read
 * from the cache only once an answer to it has begun, so the first request with each goes alone.
 */
export function withPromptCache(claude: ClaudeMessages): ClaudeMessages {
  const firstAnswers = new Map<string, Promise<unknown>>();
  return {
    async create(request) {
      const { messages: _, system, ...settings } = request;
      const cached = withCachedSystem(request);
      const prompt = JSON.stringify([system, settings]);
      const first = firstAnswers.get(prompt);
      if (first === undefined) {
        const answer = claude.create(cached);
        firstAnswers.set(prompt, answer);
        return answer;
      }
      await first.catch(() => undefined);
      return claude.create(cached);
    },
  };
}
