// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest';
import { fixtureMedia } from '#tests/fixture-media.ts';
import { QUIET_TONE, QUIET_TONE_STEPS, stubAudioDecoding } from '#tests/stub-audio-decoding.ts';
import { stubImageDecoding } from '#tests/stub-image-decoding.ts';
import {
  audioAttachment,
  boxForStrayRecording,
  encodeImages,
  imageFieldAt,
  isAudio,
  pastedFiles,
  playingForvoDownload,
  recordedFormAt,
  recordedFormNamedBy,
  showingAttachment,
  withAttached,
} from './attach.ts';
import { withGain } from './mp3-gain.ts';

const png = new File(['png'], 'image.png', { type: 'image/png' });
const pdf = new File(['pdf'], 'notes.pdf', { type: 'application/pdf' });
const forvoTone = fixtureMedia('tone-forvo-mono.mp3');

/** The bytes the page last gave an element to show. */
async function shownBytes() {
  const [blob] = vi.mocked(URL.createObjectURL).mock.lastCall ?? [];
  return blob instanceof Blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
}

describe('pastedFiles', () => {
  function clipboard(...items: Partial<DataTransferItem>[]) {
    return { items } as unknown as DataTransfer;
  }

  test('takes the file from what a copied image carries beside it', () => {
    expect(
      pastedFiles(
        clipboard(
          { kind: 'string', type: 'text/html' },
          { kind: 'file', type: 'image/png', getAsFile: () => png },
        ),
      ),
    ).toEqual([png]);
  });

  test.each([
    ['text', clipboard({ kind: 'string', type: 'text/plain' })],
    [
      'a file item with no file',
      clipboard({ kind: 'file', type: png.type, getAsFile: () => null }),
    ],
    ['nothing', null],
  ])('finds nothing in %s', (_, data) => {
    expect(pastedFiles(data)).toEqual([]);
  });
});

describe('isAudio', () => {
  test.each([
    ['an MP3', new File(['mp3'], 'a.mp3', { type: 'audio/mpeg' })],
    ['an MP3 with no type', new File(['mp3'], 'a.MP3')],
    ['audio of another format', new File(['ogg'], 'a.ogg', { type: 'audio/ogg' })],
  ])('takes %s', (_, file) => {
    expect(isAudio(file)).toBe(true);
  });

  test.each([
    ['an image', png],
    ['a PDF', pdf],
  ])('leaves %s to the images', (_, file) => {
    expect(isAudio(file)).toBe(false);
  });
});

describe('audioAttachment', () => {
  test('keeps the name and the bytes as they came', () => {
    const file = new File(['mp3'], 'pronunciation_he_בית.mp3', { type: 'audio/mpeg' });
    expect(audioAttachment(file)).toEqual({
      kind: 'new',
      filename: 'pronunciation_he_בית.mp3',
      blob: file,
    });
  });

  test('lowercases the extension, which the media route needs', () => {
    expect(audioAttachment(new File(['mp3'], 'a.MP3'))?.filename).toBe('a.mp3');
  });

  test('refuses another format', () => {
    expect(audioAttachment(new File(['ogg'], 'a.ogg', { type: 'audio/ogg' }))).toBeUndefined();
  });
});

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

describe('imageFieldAt', () => {
  function page() {
    document.body.innerHTML =
      '<p id="outside"></p><div data-image-field="variant1Prompt"><p><b id="inside"></b></p></div>';
  }

  test('names the field of the block holding the element, however deep', () => {
    page();
    expect(imageFieldAt(document.getElementById('inside'))).toBe('variant1Prompt');
  });

  test.each([
    ['an element outside every block', () => document.getElementById('outside')],
    ['the window', () => window],
    ['nothing', () => null],
  ])('names nothing for %s', (_, element) => {
    page();
    expect(imageFieldAt(element())).toBeUndefined();
  });
});

describe('recordedFormAt', () => {
  test('names the form of the box holding the element, however deep', () => {
    document.body.innerHTML =
      '<fieldset data-recorded-form="verbPast"><p><b id="inside"></b></p></fieldset>';
    expect(recordedFormAt(document.getElementById('inside'))).toBe('verbPast');
  });

  test.each([
    ['an element outside every box', '<p id="target"></p>'],
    ['a box naming no form', '<fieldset data-recorded-form="other"><p id="target"></p></fieldset>'],
  ])('names nothing for %s', (_, html) => {
    document.body.innerHTML = html;
    expect(recordedFormAt(document.getElementById('target'))).toBeUndefined();
  });

  test('names nothing for the window', () => {
    expect(recordedFormAt(window)).toBeUndefined();
  });
});

describe('boxForStrayRecording', () => {
  describe('with one box', () => {
    test.each([false, true])('picks it, filled or not (%s)', (filled) => {
      expect(boxForStrayRecording([{ form: 'word', filled }])).toBe('word');
    });
  });

  describe('with two boxes', () => {
    test.each([
      [false, true, 'word'],
      [true, false, 'verbPast'],
      [false, false, undefined],
      [true, true, undefined],
    ] as const)('with the word filled %s and the past %s, picks %s', (word, verbPast, picked) => {
      expect(
        boxForStrayRecording([
          { form: 'word', filled: word },
          { form: 'verbPast', filled: verbPast },
        ]),
      ).toBe(picked);
    });
  });
});

describe('recordedFormNamedBy', () => {
  const spellings = [
    { form: 'word', spelling: 'ללכת' },
    { form: 'verbPast', spelling: 'הלך' },
  ] as const;

  test.each([
    ['pronunciation_he_ללכת.mp3', 'word'],
    ['pronunciation_he_הלך.mp3', 'verbPast'],
    ['pronunciation_he_הלך (1).mp3', 'verbPast'],
    ['pronunciation_he_הָלַךְ.mp3', 'verbPast'],
  ])('names the form %s spells', (filename, form) => {
    expect(recordedFormNamedBy(filename, spellings)).toBe(form);
  });

  test.each([
    ['another word', 'pronunciation_he_דג.mp3'],
    ['a name Forvo did not give', 'recording.mp3'],
  ])('names nothing for %s', (_, filename) => {
    expect(recordedFormNamedBy(filename, spellings)).toBeUndefined();
  });

  test('names nothing when both forms share the spelling', () => {
    expect(
      recordedFormNamedBy('pronunciation_he_דג.mp3', [
        { form: 'word', spelling: 'דג' },
        { form: 'verbPast', spelling: 'דג' },
      ]),
    ).toBeUndefined();
  });
});

describe('encodeImages', () => {
  test('encodes every file, refusing none', async () => {
    stubImageDecoding();
    const { encoded, refusal } = await encodeImages([png, png]);
    expect(encoded).toHaveLength(2);
    expect(refusal).toBeUndefined();
  });

  describe('when the browser cannot decode a file', () => {
    test('names it, and encodes the rest', async () => {
      stubImageDecoding();
      vi.stubGlobal('createImageBitmap', async (file: File) => {
        if (file === pdf) throw new Error('undecodable');
        return { width: 10, height: 10, close: () => {} };
      });
      const { encoded, refusal } = await encodeImages([pdf, png]);
      expect(encoded).toHaveLength(1);
      expect(refusal).toBe(
        "The card helper can't read notes.pdf as an image. Choose another image.",
      );
    });
  });
});

describe('withAttached', () => {
  const first = { kind: 'new', filename: 'paste-a.jpg', blob: new Blob(['a']) } as const;
  const second = { kind: 'new', filename: 'paste-b.jpg', blob: new Blob(['b']) } as const;

  test('adds after what is attached', () => {
    expect(withAttached([first], [second])).toEqual([first, second]);
  });

  test('keeps the first image under a name it already has', () => {
    const repeat = { kind: 'new', filename: 'paste-a.jpg', blob: new Blob(['a again']) } as const;
    expect(withAttached([first], [repeat, second, second])).toEqual([first, second]);
  });

  test('keeps an image Anki holds over a paste of it', () => {
    const held = { kind: 'stored', filename: 'paste-a.jpg' } as const;
    expect(withAttached([held], [first])).toEqual([held]);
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
