import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';

/**
 * `claude`, with each system prompt cached, since an eval sends one dozens of times. A prompt can be read
 * from the cache only once an answer to it has begun, so the first request with each goes alone.
 */
export function withPromptCache(claude: ClaudeMessages): ClaudeMessages {
  const firstAnswers = new Map<string, Promise<unknown>>();
  return {
    async create(request) {
      const { messages: _, system, ...settings } = request;
      const cached = {
        ...request,
        ...(typeof system === 'string' && {
          system: [
            { type: 'text' as const, text: system, cache_control: { type: 'ephemeral' as const } },
          ],
        }),
      };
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
