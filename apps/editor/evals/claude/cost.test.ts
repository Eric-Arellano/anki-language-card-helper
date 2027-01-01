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

test('dollars halves the price of a batch, and counts a cache that lasts an hour', () => {
  const usage = {
    input_tokens: 100_000,
    cache_creation_input_tokens: 200_000,
    cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 200_000 },
    cache_read_input_tokens: 1_000_000,
    output_tokens: 50_000,
    service_tier: 'batch',
  } as Anthropic.Beta.BetaUsage;
  expect(dollars(usage).paid).toBeCloseTo((0.4 + 1.6 + 0.2 + 1) / 2);
});
