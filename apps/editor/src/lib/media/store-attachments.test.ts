// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest';
import { fixtureMedia } from '#tests/fixture-media.ts';
import { QUIET_TONE, QUIET_TONE_STEPS, stubAudioDecoding } from '#tests/stub-audio-decoding.ts';
import { withGain } from './mp3-gain.ts';
import { storeAttachments } from './store-attachments.ts';

const forvoTone = fixtureMedia('tone-forvo-mono.mp3');

function base64(bytes: Uint8Array | undefined) {
  return Buffer.from(bytes ?? []).toString('base64');
}

describe('storeAttachments', () => {
  const attachments = ['paste-1.jpg', 'paste-2.jpg'].map((filename) => ({
    kind: 'new' as const,
    filename,
    blob: new Blob([filename]),
  }));

  test('stores one file at a time, and gives the name Anki used for each', async () => {
    let storing = 0;
    const bodies: unknown[] = [];
    vi.stubGlobal('fetch', async (_path: string, init: RequestInit) => {
      expect(++storing).toBe(1);
      const body = JSON.parse(String(init.body));
      bodies.push(body);
      await new Promise((resolve) => setTimeout(resolve));
      storing--;
      return Response.json({ filename: `stored-${body.filename}` });
    });
    expect(await storeAttachments(attachments)).toEqual(
      new Map([
        ['paste-1.jpg', 'stored-paste-1.jpg'],
        ['paste-2.jpg', 'stored-paste-2.jpg'],
      ]),
    );
    expect(bodies).toEqual([
      { filename: 'paste-1.jpg', data: btoa('paste-1.jpg') },
      { filename: 'paste-2.jpg', data: btoa('paste-2.jpg') },
    ]);
  });

  test('levels a recording, and stores a picture as it came', async () => {
    stubAudioDecoding(QUIET_TONE);
    const fetch = vi.fn(async (_path: string, _init: RequestInit) =>
      Response.json({ filename: 'stored' }),
    );
    vi.stubGlobal('fetch', fetch);
    await storeAttachments(
      ['a.mp3', 'a.jpg'].map((filename) => ({
        kind: 'new',
        filename,
        blob: new Blob([forvoTone]),
      })),
    );
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(String(init.body)))).toEqual([
      { filename: 'a.mp3', data: base64(withGain(forvoTone, QUIET_TONE_STEPS)) },
      { filename: 'a.jpg', data: base64(forvoTone) },
    ]);
  });

  describe('when Anki refuses a file', () => {
    test('rejects without trying the rest', async () => {
      const fetch = vi.fn(async () =>
        Response.json({ details: 'collection is not available' }, { status: 502 }),
      );
      vi.stubGlobal('fetch', fetch);
      await expect(storeAttachments(attachments)).rejects.toThrow(
        '/api/anki/media answered 502: collection is not available',
      );
      expect(fetch).toHaveBeenCalledOnce();
    });
  });
});
