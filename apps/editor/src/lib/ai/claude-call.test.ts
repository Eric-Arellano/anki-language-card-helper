import { AiError, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { describe, expect, test, vi } from 'vitest';
import { createClaudeCall } from './claude-call.svelte.ts';

function startCall() {
  const onclaudeoff = vi.fn();
  return { onclaudeoff, call: createClaudeCall({ onclaudeoff }) };
}

describe('createClaudeCall', () => {
  test('is asking until the answer is used, then idle', async () => {
    const { call } = startCall();
    expect(call.status).toEqual({ kind: 'idle' });
    const running = call.run(async () => undefined);
    expect(call.status).toEqual({ kind: 'asking' });
    await running;
    expect(call.status).toEqual({ kind: 'idle' });
  });

  test('keeps what to say about an answer', async () => {
    const { call } = startCall();
    await call.run(async () => 'Claude had nothing to add.');
    expect(call.status).toEqual({ kind: 'answered', message: 'Claude had nothing to add.' });
  });

  test('asks nothing more while a request runs', async () => {
    const { call } = startCall();
    const second = vi.fn(async () => undefined);
    const running = call.run(async () => undefined);
    await call.run(second);
    await running;
    expect(second).not.toHaveBeenCalled();
  });

  test('says why it failed, until asked again', async () => {
    const { onclaudeoff, call } = startCall();
    await call.run(() => Promise.reject(new AiError('Claude declined to answer.')));
    expect(call.status).toEqual({ kind: 'failed', message: 'Claude declined to answer.' });
    expect(onclaudeoff).not.toHaveBeenCalled();
    await call.run(async () => undefined);
    expect(call.status).toEqual({ kind: 'idle' });
  });

  test('says Claude is off once the spend limit is reached', async () => {
    const { onclaudeoff, call } = startCall();
    const off = new ClaudeOffError({ kind: 'spendLimit', limit: 'own' });
    await call.run(() => Promise.reject(off));
    expect(call.status).toEqual({ kind: 'failed', message: off.message });
    expect(onclaudeoff).toHaveBeenCalledExactlyOnceWith(off.access);
  });
});
