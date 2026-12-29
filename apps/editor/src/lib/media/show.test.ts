// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest';
import { fixtureMedia } from '#tests/fixture-media.ts';
import { QUIET_TONE, QUIET_TONE_STEPS, stubAudioDecoding } from '#tests/stub-audio-decoding.ts';
import { withGain } from './mp3-gain.ts';
import { playingForvoDownload, showingAttachment } from './show.ts';

const forvoTone = fixtureMedia('tone-forvo-mono.mp3');

/** The bytes the page last gave an element to show. */
async function shownBytes() {
  const [blob] = vi.mocked(URL.createObjectURL).mock.lastCall ?? [];
  return blob instanceof Blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
}

describe('showingAttachment', () => {
  describe('for a new file', () => {
    test('shows its bytes, until the element stops showing it', () => {
      URL.createObjectURL = vi.fn(() => 'blob:preview');
      URL.revokeObjectURL = vi.fn();
      const image = document.createElement('img');
      const stopShowing = showingAttachment({ kind: 'new', filename: 'a.jpg', blob: new Blob() })(
        image,
      );
      expect(image.getAttribute('src')).toBe('blob:preview');
      stopShowing?.();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    });
  });

  describe('for a new recording', () => {
    test('plays it leveled, as it will be stored', async () => {
      stubAudioDecoding(QUIET_TONE);
      URL.createObjectURL = vi.fn(() => 'blob:preview');
      const player = document.createElement('audio');
      showingAttachment({ kind: 'new', filename: 'a.mp3', blob: new Blob([forvoTone]) })(player);
      await vi.waitFor(() => expect(player.getAttribute('src')).toBe('blob:preview'));
      expect(await shownBytes()).toEqual(withGain(forvoTone, QUIET_TONE_STEPS));
    });
  });

  describe('for a file Anki holds', () => {
    function ankiGiving(reply: unknown) {
      const reads: unknown[] = [];
      vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
        reads.push(JSON.parse(String(init.body)));
        return Response.json({ result: reply, error: null });
      });
      return reads;
    }

    test('shows the bytes Anki gives, as the type its name says, until the element stops', async () => {
      const reads = ankiGiving(btoa('mp3'));
      const createObjectURL = vi.fn((_: Blob) => 'blob:stored');
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = vi.fn();
      const player = document.createElement('audio');
      const stopShowing = showingAttachment({
        kind: 'stored',
        filename: 'pronunciation_he_בית_ספר.mp3',
      })(player);
      await vi.waitFor(() => expect(player.getAttribute('src')).toBe('blob:stored'));
      expect(reads).toEqual([
        { action: 'retrieveMediaFile', params: { filename: 'pronunciation_he_בית_ספר.mp3' } },
      ]);
      const [blob] = createObjectURL.mock.calls[0] ?? [];
      expect([await blob?.text(), blob?.type]).toEqual(['mp3', 'audio/mpeg']);
      stopShowing?.();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:stored');
    });

    test('shows nothing once the element stops before Anki answers', async () => {
      ankiGiving(btoa('jpeg'));
      URL.createObjectURL = vi.fn(() => 'blob:stored');
      const image = document.createElement('img');
      showingAttachment({ kind: 'stored', filename: 'a.jpg' })(image)?.();
      await new Promise((resolve) => setTimeout(resolve));
      expect(URL.createObjectURL).not.toHaveBeenCalled();
      expect(image.hasAttribute('src')).toBe(false);
    });

    test('shows nothing when Anki refuses the read', async () => {
      vi.stubGlobal('fetch', async () =>
        Response.json({ result: null, error: 'collection is not available' }),
      );
      URL.createObjectURL = vi.fn(() => 'blob:stored');
      showingAttachment({ kind: 'stored', filename: 'a.jpg' })(document.createElement('img'));
      await new Promise((resolve) => setTimeout(resolve));
      expect(URL.createObjectURL).not.toHaveBeenCalled();
    });
  });
});

describe('playingForvoDownload', () => {
  test('plays it leveled, as it will be stored', async () => {
    stubAudioDecoding(QUIET_TONE);
    vi.stubGlobal('fetch', async () => new Response(forvoTone));
    URL.createObjectURL = vi.fn(() => 'blob:download');
    const player = document.createElement('audio');
    playingForvoDownload('pronunciation_he_דג.mp3')(player);
    await vi.waitFor(() => expect(player.getAttribute('src')).toBe('blob:download'));
    expect(await shownBytes()).toEqual(withGain(forvoTone, QUIET_TONE_STEPS));
  });

  test('plays the bytes of the file it names, until the element stops', async () => {
    const fetch = vi.fn(async (_: string) => new Response('mp3'));
    vi.stubGlobal('fetch', fetch);
    URL.createObjectURL = vi.fn(() => 'blob:download');
    URL.revokeObjectURL = vi.fn();
    const player = document.createElement('audio');
    const stopPlaying = playingForvoDownload('pronunciation_he_דג (1).mp3')(player);
    await vi.waitFor(() => expect(player.getAttribute('src')).toBe('blob:download'));
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      `/api/forvo/downloads/file?filename=${encodeURIComponent('pronunciation_he_דג (1).mp3')}`,
    ]);
    stopPlaying();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:download');
  });

  describe("when the file can't be read", () => {
    test('leaves the player empty', async () => {
      vi.stubGlobal('fetch', async () => Response.json({ message: 'Gone' }, { status: 404 }));
      const player = document.createElement('audio');
      playingForvoDownload('gone.mp3')(player);
      await new Promise((resolve) => setTimeout(resolve));
      expect(player.hasAttribute('src')).toBe(false);
    });
  });
});
