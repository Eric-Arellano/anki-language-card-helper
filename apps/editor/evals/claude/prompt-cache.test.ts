import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, test, vi } from 'vitest';
import { suggestPrompt } from '#lib/ai/suggest.ts';
import { withPromptCache } from './prompt-cache.ts';
import { SUGGEST_CASES } from './suggest/cases.ts';

function requestFor(name: string): Anthropic.Beta.MessageCreateParamsNonStreaming {
  const found = SUGGEST_CASES.find((each) => each.name === name);
  if (found === undefined) throw new Error(`No case named ${name}`);
  const { system, user } = suggestPrompt(found.request);
  return {
    model: 'claude-opus-5-6',
    max_tokens: 16000,
    system,
    messages: [{ role: 'user', content: user }],
  };
}

// Each call waits to be settled by hand.
function waitingClaude() {
  const calls: PromiseWithResolvers<Anthropic.Beta.BetaMessage>[] = [];
  const create = vi.fn((_: Anthropic.Beta.MessageCreateParamsNonStreaming) => {
    const call = Promise.withResolvers<Anthropic.Beta.BetaMessage>();
    calls.push(call);
    return call.promise;
  });
  return { create, calls };
}

describe('withPromptCache', () => {
  const noun = requestFor('ספר');

  test('marks the system prompt as cached, and changes nothing else', () => {
    const claude = waitingClaude();
    withPromptCache(claude).create(noun);
    expect(claude.create).toHaveBeenCalledWith({
      ...noun,
      system: [{ type: 'text', text: noun.system, cache_control: { type: 'ephemeral' } }],
    });
  });

  test('holds back a request until the first with its prompt is answered, even by a failure', async () => {
    const claude = waitingClaude();
    const cached = withPromptCache(claude);
    const failed = cached.create(noun);
    cached.create(requestFor('עיר'));
    cached.create(requestFor('לחכות'));
    await Promise.resolve();
    // The verb's prompt is another one.
    expect(claude.create).toHaveBeenCalledTimes(2);

    claude.calls[0]?.reject(new Error('Overloaded'));
    await expect(failed).rejects.toThrow('Overloaded');
    await vi.waitFor(() => expect(claude.create).toHaveBeenCalledTimes(3));
  });
});
