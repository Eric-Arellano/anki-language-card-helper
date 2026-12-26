import { afterEach, describe, expect, test, vi } from 'vitest';
import { fetchFromAnki } from './bridge.ts';
import { AddonError, getBlob, getJson, postJsonForReply } from './http.ts';
import { replyToPage, stubPycmd } from './testing/stub-pycmd.ts';

describe('a request made inside Anki', () => {
  afterEach(() => vi.useRealTimers());

  test('goes over the bridge as its method, path, headers and body, and not to the network', async () => {
    const pycmd = stubPycmd(() => ({ status: 200, headers: {}, body: { result: 6, error: null } }));
    expect(await postJsonForReply('/api/anki/read', { action: 'version' })).toEqual({
      result: 6,
      error: null,
    });
    expect(JSON.parse(pycmd.mock.calls[0]?.[0] ?? '')).toEqual({
      id: expect.any(String),
      method: 'POST',
      path: '/api/anki/read',
      headers: { 'content-type': 'application/json' },
      body: '{"action":"version"}',
    });
  });

  test('rejects with the status and message the add-on refused with', async () => {
    stubPycmd(() => ({ status: 404, headers: {}, body: { details: 'Not found' } }));
    await expect(getJson('/api/forvo/downloads')).rejects.toEqual(
      new AddonError({ details: '/api/forvo/downloads answered 404: Not found' }, 404),
    );
  });

  test("answers with a file's bytes and type", async () => {
    stubPycmd(() => ({
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
      base64: btoa('mp3 bytes'),
    }));
    const blob = await getBlob('/api/forvo/downloads/file?filename=a.mp3');
    expect({ type: blob.type, text: await blob.text() }).toEqual({
      type: 'audio/mpeg',
      text: 'mp3 bytes',
    });
  });

  test('gets its own answer when a later request is answered first', async () => {
    const pycmd = stubPycmd(() => undefined);
    const answers = Promise.all([getJson('/api/forvo/downloads'), getJson('/api/draft')]);
    await vi.waitFor(() => expect(pycmd).toHaveBeenCalledTimes(2));
    for (const [message] of pycmd.mock.calls.toReversed()) {
      const { id, path } = JSON.parse(message);
      replyToPage(id, { status: 200, headers: {}, body: path });
    }
    expect(await answers).toEqual(['/api/forvo/downloads', '/api/draft']);
  });

  test('waits for Anki to define its bridge', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('qt', {});
    const answer = getJson('/api/claude/access');
    await vi.advanceTimersByTimeAsync(50);
    stubPycmd(() => ({ status: 200, headers: {}, body: { kind: 'noKey' } }));
    await vi.advanceTimersByTimeAsync(50);
    expect(await answer).toEqual({ kind: 'noKey' });
  });
});

describe('fetchFromAnki', () => {
  const messagesUrl = 'http://127.0.0.1:5173/api/claude/v1/messages?beta=true';

  test('asks the add-on for the path of a whole URL', async () => {
    const pycmd = stubPycmd(() => ({
      status: 429,
      headers: { 'content-type': 'application/json', 'retry-after': '30' },
      base64: btoa('{"type":"error"}'),
    }));
    const response = await fetchFromAnki(messagesUrl, {
      method: 'POST',
      headers: new Headers({ 'Anthropic-Version': '2026-10-21' }),
      body: '{}',
    });
    expect(JSON.parse(pycmd.mock.calls[0]?.[0] ?? '')).toEqual({
      id: expect.any(String),
      method: 'POST',
      path: '/api/claude/v1/messages?beta=true',
      headers: { 'anthropic-version': '2026-10-21' },
      body: '{}',
    });
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('30');
    expect(await response.json()).toEqual({ type: 'error' });
  });

  test('stops waiting once aborted, and drops the answer', async () => {
    const pycmd = stubPycmd(() => undefined);
    const controller = new AbortController();
    const answer = fetchFromAnki(messagesUrl, { method: 'POST', signal: controller.signal });
    await vi.waitFor(() => expect(pycmd).toHaveBeenCalledOnce());
    controller.abort();
    await expect(answer).rejects.toHaveProperty('name', 'AbortError');

    const { id } = JSON.parse(pycmd.mock.calls[0]?.[0] ?? '');
    expect(() => replyToPage(id, { status: 200, headers: {}, body: null })).not.toThrow();
  });

  test('asks nothing when aborted before it starts', async () => {
    const pycmd = stubPycmd(() => undefined);
    await expect(
      fetchFromAnki(messagesUrl, { method: 'POST', signal: AbortSignal.abort() }),
    ).rejects.toHaveProperty('name', 'AbortError');
    expect(pycmd).not.toHaveBeenCalled();
  });
});
