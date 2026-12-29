import { AiError, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { describe, expect, test, vi } from 'vitest';
import { createAsking } from './asking.svelte.ts';

function startAsking() {
  const onclaudeoff = vi.fn();
  return { onclaudeoff, asking: createAsking({ onclaudeoff }) };
}

describe('createAsking', () => {
  test('is asking until the answer is used, then idle', async () => {
    const { asking } = startAsking();
    expect(asking.current).toEqual({ kind: 'idle' });
    const running = asking.run(async () => undefined);
    expect(asking.current).toEqual({ kind: 'asking' });
    await running;
    expect(asking.current).toEqual({ kind: 'idle' });
  });

  test('keeps what to say about an answer', async () => {
    const { asking } = startAsking();
    await asking.run(async () => 'Claude had nothing to add.');
    expect(asking.current).toEqual({ kind: 'answered', message: 'Claude had nothing to add.' });
  });

  test('asks nothing more while a request runs', async () => {
    const { asking } = startAsking();
    const second = vi.fn(async () => undefined);
    const running = asking.run(async () => undefined);
    await asking.run(second);
    await running;
    expect(second).not.toHaveBeenCalled();
  });

  test('says why it failed, until asked again', async () => {
    const { onclaudeoff, asking } = startAsking();
    await asking.run(() => Promise.reject(new AiError('Claude declined to answer.')));
    expect(asking.current).toEqual({ kind: 'failed', message: 'Claude declined to answer.' });
    expect(onclaudeoff).not.toHaveBeenCalled();
    await asking.run(async () => undefined);
    expect(asking.current).toEqual({ kind: 'idle' });
  });

  test('says Claude is off once the spend limit is reached', async () => {
    const { onclaudeoff, asking } = startAsking();
    const off = new ClaudeOffError({ kind: 'spendLimit', limit: 'own' });
    await asking.run(() => Promise.reject(off));
    expect(asking.current).toEqual({ kind: 'failed', message: off.message });
    expect(onclaudeoff).toHaveBeenCalledExactlyOnceWith(off.access);
  });
});
