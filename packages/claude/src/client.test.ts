import creditBalanceSpent from '@anki-hebrew/tests/fixtures/claude/credit-balance-spent.json' with {
  type: 'json',
};
import invalidApiKey from '@anki-hebrew/tests/fixtures/claude/invalid-api-key.json' with {
  type: 'json',
};
import spendCapReached from '@anki-hebrew/tests/fixtures/claude/spend-cap-reached.json' with {
  type: 'json',
};
import spendLimitReached from '@anki-hebrew/tests/fixtures/claude/spend-limit-reached.json' with {
  type: 'json',
};
import Anthropic, { type APIError } from '@anthropic-ai/sdk';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  AiError,
  askForStructured as askWith,
  type ClaudeMessages,
  ClaudeOffError,
  LEARNER_FACING_ERROR_TYPE,
  type RequestSettings,
  type StructuredRequest,
} from './client.ts';
import { claudeMessage, failingClaude, fakeClaude, textBlock } from './testing/fake-claude.ts';

const request = {
  system: 'Answer with the word’s gender.',
  user: 'ספר',
  schema: z.object({ gender: z.enum(['m', 'f']) }),
};

function apiError(status: number, message: string): APIError {
  return Anthropic.APIError.generate(
    status,
    { type: 'error', error: { type: 'error', message } },
    undefined,
    new Headers(),
  );
}

const settings: RequestSettings = {
  model: 'claude-opus-5-6',
  output_config: { effort: 'medium' },
  max_tokens: 1000,
};

function askForStructured<T>(request: StructuredRequest<T>, messages: ClaudeMessages) {
  return askWith(request, messages, settings);
}

describe('askForStructured', () => {
  describe('when Claude answers', () => {
    test('sends the settings, the system prompt and the message, and returns the parsed answer', async () => {
      const messages = fakeClaude(claudeMessage('end_turn', [textBlock('{"gender":"m"}')]));

      expect(await askForStructured(request, messages)).toEqual({ gender: 'm' });
      expect(messages.create).toHaveBeenCalledWith({
        model: 'claude-opus-5-6',
        max_tokens: 1000,
        system: 'Answer with the word’s gender.',
        messages: [{ role: 'user', content: 'ספר' }],
        output_config: {
          effort: 'medium',
          format: expect.objectContaining({ type: 'json_schema' }),
        },
      });
    });

    test('reads the text block after a thinking block', async () => {
      const thinking = { type: 'thinking', thinking: '', signature: 'sig' } as const;
      const messages = fakeClaude(
        claudeMessage('end_turn', [thinking, textBlock('{"gender":"f"}')]),
      );
      expect(await askForStructured(request, messages)).toEqual({ gender: 'f' });
    });

    test('rejects an answer that fails the schema', async () => {
      const messages = fakeClaude(claudeMessage('end_turn', [textBlock('{"gender":"n"}')]));
      await expect(askForStructured(request, messages)).rejects.toThrow(
        new AiError('The card helper couldn’t read Claude’s answer. Try again.'),
      );
    });

    test('rejects an answer with no text', async () => {
      await expect(
        askForStructured(request, fakeClaude(claudeMessage('end_turn', []))),
      ).rejects.toThrow(new AiError('Claude sent no answer. Try again.'));
    });
  });

  describe('when Claude stops early', () => {
    test('rejects a refusal', async () => {
      const messages = fakeClaude(claudeMessage('refusal', [textBlock('{"gen')]));
      await expect(askForStructured(request, messages)).rejects.toThrow(
        new AiError('Claude declined to answer.'),
      );
    });

    test('rejects an answer cut off at max_tokens', async () => {
      const messages = fakeClaude(claudeMessage('max_tokens', [textBlock('{"gen')]));
      await expect(askForStructured(request, messages)).rejects.toThrow(
        new AiError('Claude’s answer was cut off. Try again.'),
      );
    });

    test('rejects an answer that Anthropic says didn’t fit the schema', async () => {
      const messages = fakeClaude(claudeMessage('schema_enforcement_failed', [textBlock('{"gen')]));
      await expect(askForStructured(request, messages)).rejects.toThrow(
        new AiError('Claude’s answer was unusable. Try again.'),
      );
    });
  });

  describe('when the API fails', () => {
    test.each([
      [
        apiError(429, 'rate_limit_error'),
        'Claude got too many requests. Wait a minute, then try again.',
      ],
      [
        apiError(529, 'Overloaded'),
        'Claude is too busy to answer. Wait a few minutes, then try again.',
      ],
      [new Anthropic.APIConnectionTimeoutError(), 'Claude took too long to answer. Try again.'],
      [
        new Anthropic.APIConnectionError({ message: 'Connection error.' }),
        'Can’t reach the card helper. Wait a minute, then try again.',
      ],
    ])('rejects %o saying so', async (error, message) => {
      await expect(askForStructured(request, failingClaude(error))).rejects.toEqual(
        new AiError(message, { cause: error }),
      );
    });

    test('rejects a pass-through’s own error in its words', async () => {
      const error = Anthropic.APIError.generate(
        502,
        { type: 'error', error: { type: LEARNER_FACING_ERROR_TYPE, message: 'Are you online?' } },
        undefined,
        new Headers(),
      );
      await expect(askForStructured(request, failingClaude(error))).rejects.toThrow(
        new AiError('Are you online?'),
      );
    });

    // Through the SDK itself, which picks the error's class from its status and code.
    test.each([
      [
        'a limit the account set',
        400,
        spendLimitReached,
        { kind: 'spendLimit', limit: 'own' },
        'Claude reached the Anthropic account’s spend limit.',
      ],
      [
        'its tier’s monthly cap',
        429,
        spendCapReached,
        { kind: 'spendLimit', limit: 'tier' },
        'Claude reached the Anthropic account’s spend limit.',
      ],
      [
        'a spent balance',
        400,
        creditBalanceSpent,
        { kind: 'noCredit' },
        'The Anthropic account is out of credit.',
      ],
      [
        'a refused key',
        401,
        invalidApiKey,
        { kind: 'keyRefused' },
        'Anthropic refused your Claude key.',
      ],
    ])('rejects %s as Claude being off', async (_, status, body, access, message) => {
      const anthropicAnswering = new Anthropic({
        apiKey: 'test',
        maxRetries: 0,
        fetch: async () => Response.json(body, { status }),
      }).beta.messages;

      const rejection = askForStructured(request, anthropicAnswering);
      await expect(rejection).rejects.toBeInstanceOf(ClaudeOffError);
      await expect(rejection).rejects.toHaveProperty('access', access);
      await expect(rejection).rejects.toHaveProperty('message', message);
    });

    test('lets through an error that only a bug explains', async () => {
      const bug = apiError(400, 'prompt is too long');
      await expect(askForStructured(request, failingClaude(bug))).rejects.toBe(bug);
    });

    test('lets an error from outside the SDK through', async () => {
      const bug = new TypeError('not a function');
      await expect(askForStructured(request, failingClaude(bug))).rejects.toBe(bug);
    });
  });
});
