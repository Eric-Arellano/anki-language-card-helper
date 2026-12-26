// @vitest-environment jsdom

import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import { fetchWordInProgress, keepWordInProgress, type WordInProgress } from './draft.ts';
import { stubPycmd } from './testing/stub-pycmd.ts';

/** The add-on, holding `kept` as `/api/draft` does, through JSON as the bridge carries it. */
function stubAddon({ kept = 'null' }: { kept?: string } = {}) {
  const addon = { kept, writes: 0 };
  stubPycmd(({ method, body }) => {
    if (method === 'GET') return { status: 200, headers: {}, body: JSON.parse(addon.kept) };
    addon.kept = body;
    addon.writes += 1;
    return { status: 200, headers: {}, body: null };
  });
  return addon;
}

function dag(): WordInProgress {
  const draft = emptyCardDraft();
  draft.inputs.word = 'דָּג';
  return { note: undefined, draft, picked: undefined };
}

describe('keepWordInProgress', () => {
  test('has the add-on keep a word that fetchWordInProgress answers with, files included', async () => {
    const addon = stubAddon();
    const word = dag();
    const blob = new Blob([Uint8Array.of(0, 255, 128)], { type: 'image/jpeg' });
    word.draft.media.images.push({ kind: 'new', filename: 'paste-a.jpg', blob });
    keepWordInProgress(word);
    await vi.waitFor(() => expect(addon.writes).toBe(1));

    const fetched = await fetchWordInProgress();
    const [image] = fetched?.draft.media.images ?? [];
    if (image?.kind !== 'new') throw new Error('the image came back without its file');
    expect(image.blob.type).toBe('image/jpeg');
    expect(new Uint8Array(await image.blob.arrayBuffer())).toEqual(Uint8Array.of(0, 255, 128));
    // JSON leaves out what is `undefined`, which `toEqual` ignores.
    expect({ ...fetched?.draft, media: undefined }).toEqual({ ...word.draft, media: undefined });
  });

  test('writes only the last of the words that replace each other before a pause', async () => {
    const addon = stubAddon();
    keepWordInProgress(dag())();
    keepWordInProgress(dag());
    await outlastTypingPause();
    expect(addon.writes).toBe(1);
  });

  test('drops the last word when there is none in progress', async () => {
    const addon = stubAddon({ kept: '{"version":"1","word":{}}' });
    keepWordInProgress(undefined);
    await vi.waitFor(() => expect(addon.kept).toBe('null'));
  });

  describe('outside Anki', () => {
    test('sends nothing', async () => {
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);
      keepWordInProgress(dag());
      await outlastTypingPause();
      expect(await fetchWordInProgress()).toBeUndefined();
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});

describe('fetchWordInProgress', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  test('answers with none when the add-on keeps none', async () => {
    stubAddon();
    expect(await fetchWordInProgress()).toBeUndefined();
  });

  test('answers with none for a word another build kept', async () => {
    stubAddon({ kept: JSON.stringify({ version: 'older', word: dag() }) });
    expect(await fetchWordInProgress()).toBeUndefined();
  });

  test('answers with none when the add-on fails', async () => {
    stubPycmd(() => ({ status: 500, headers: {}, body: { message: 'Internal Error' } }));
    expect(await fetchWordInProgress()).toBeUndefined();
  });
});
