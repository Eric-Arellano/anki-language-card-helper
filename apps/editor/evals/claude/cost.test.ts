import type Anthropic from '@anthropic-ai/sdk';
import { expect, test } from 'vitest';
import { dollars } from './cost.ts';

test('dollars tells what caching saved from what the app would pay', () => {
  const usage = {
    input_tokens: 100_000,
    cache_creation_input_tokens: 200_000,
    cache_read_input_tokens: 1_000_000,
    output_tokens: 50_000,
  } as Anthropic.Beta.BetaUsage;
  const { paid, inApp } = dollars(usage);
  expect(paid).toBeCloseTo(0.4 + 1 + 0.2 + 1);
  expect(inApp).toBeCloseTo(5.2 + 1);
});
