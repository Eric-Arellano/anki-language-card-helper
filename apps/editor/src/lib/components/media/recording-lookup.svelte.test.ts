// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import type { ForvoDownload } from '@anki-hebrew/card/forvo-filename.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchReadings } from '#lib/api/dictionary.ts';
import { fetchForvoDownload, fetchForvoDownloads } from '#lib/api/forvo.ts';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createRecordingLookup } from './recording-lookup.svelte.ts';

vi.mock('#lib/api/dictionary.ts', () => ({ fetchReadings: vi.fn() }));
vi.mock('#lib/api/forvo.ts', () => ({ fetchForvoDownload: vi.fn(), fetchForvoDownloads: vi.fn() }));

const downloadsOf = vi.mocked(fetchForvoDownloads);
const fileOf = vi.mocked(fetchForvoDownload);
const readingsOf = vi.mocked(fetchReadings);

const DAG: ForvoDownload = {
  filename: 'pronunciation_he_דג.mp3',
  storeAs: 'pronunciation_he_דג.mp3',
};
const DAG_AGAIN: ForvoDownload = { ...DAG, filename: 'pronunciation_he_דג (1).mp3' };
const SEFER: ForvoDownload = {
  filename: 'pronunciation_he_ספר.mp3',
  storeAs: 'pronunciation_he_ספר.mp3',
};
const SEFER_READINGS = ['סֵפֶר', 'סַפָּר', 'סָפַר'];
const mine: Attachment = { kind: 'new', filename: 'mine.mp3', blob: new Blob(['mine']) };

let stop: () => void = () => {};

/** The lookup of a box that a test types into, as the learner would. */
function lookupOf(typed: { spelling: string; pointed?: string }, attached?: Attachment) {
  let spelling = $state(typed.spelling);
  let pointed = $state(typed.pointed ?? '');
  let audio = $state.raw(attached);
  let lookup!: ReturnType<typeof createRecordingLookup>;
  stop = $effect.root(() => {
    lookup = createRecordingLookup({
      spelling: () => spelling,
      pointed: () => pointed,
      audio: () => audio,
      setAudio: (next) => {
        audio = next;
      },
    });
  });
  flushSync();
  return {
    lookup,
    attached: () => audio,
    typeSpelling(next: string) {
      spelling = next;
      flushSync();
    },
    setAttached(next: Attachment) {
      audio = next;
      flushSync();
    },
    typePointed(next: string) {
      pointed = next;
      flushSync();
    },
  };
}

function outlastPause() {
  return vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
}

function foundAudio({ storeAs }: ForvoDownload, foundFor: string): Attachment {
  return { kind: 'new', filename: storeAs, blob: expect.any(File), foundFor };
}

beforeEach(() => {
  vi.useFakeTimers();
  downloadsOf.mockReset().mockResolvedValue({ kind: 'found', downloads: [] });
  fileOf.mockReset().mockImplementation(async ({ storeAs }) => new File(['mp3'], storeAs));
  readingsOf.mockReset().mockResolvedValue([]);
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('createRecordingLookup', () => {
  describe('with one download', () => {
    beforeEach(() => {
      downloadsOf.mockResolvedValue({ kind: 'found', downloads: [DAG] });
    });

    test('attaches it once typing pauses', async () => {
      const { lookup, attached } = lookupOf({ spelling: ' דג ' });
      expect(downloadsOf).not.toHaveBeenCalled();
      await outlastPause();
      expect(downloadsOf).toHaveBeenCalledExactlyOnceWith('דג');
      expect(attached()).toEqual(foundAudio(DAG, 'דג'));
      expect(lookup.pickup).toBeUndefined();
    });

    test('drops it for another spelling', async () => {
      const { attached, typeSpelling } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      typeSpelling('דגל');
      expect(attached()).toBeUndefined();
    });

    test('offers it once removed, instead of attaching it again', async () => {
      const { lookup, attached } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      lookup.remove();
      await outlastPause();
      expect(attached()).toBeUndefined();
      expect(lookup.pickup).toEqual({ kind: 'choices', downloads: [DAG] });
    });
  });

  describe('with a found recording from before the window closed', () => {
    test('keeps it for its own spelling, though Downloads has it no more', async () => {
      const found: Attachment = { ...mine, foundFor: 'דג' };
      const { attached } = lookupOf({ spelling: 'דג' }, found);
      await outlastPause();
      expect(attached()).toBe(found);
    });
  });

  describe('with several downloads', () => {
    test('offers each, and attaches the one picked', async () => {
      downloadsOf.mockResolvedValue({ kind: 'found', downloads: [DAG_AGAIN, DAG] });
      const { lookup, attached } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      expect(attached()).toBeUndefined();
      expect(lookup.pickup).toEqual({ kind: 'choices', downloads: [DAG_AGAIN, DAG] });

      await lookup.pick(DAG_AGAIN);
      expect(fileOf).toHaveBeenCalledExactlyOnceWith(DAG_AGAIN);
      expect(attached()).toEqual(foundAudio(DAG_AGAIN, 'דג'));
      expect(lookup.pickup).toBeUndefined();
    });

    test('stops offering them as soon as the spelling changes', async () => {
      downloadsOf.mockResolvedValue({ kind: 'found', downloads: [DAG_AGAIN, DAG] });
      const { lookup, typeSpelling } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      expect(lookup.pickup).toEqual({ kind: 'choices', downloads: [DAG_AGAIN, DAG] });
      typeSpelling('דגל');
      expect(lookup.pickup).toBeUndefined();
    });
  });

  describe('for a spelling with several readings', () => {
    const listenForSefer = { listenFor: 'סֵפֶר', others: ['סַפָּר', 'סָפַר'] };

    beforeEach(() => {
      downloadsOf.mockResolvedValue({ kind: 'found', downloads: [SEFER] });
      readingsOf.mockResolvedValue(SEFER_READINGS);
    });

    test('offers a lone download, and once picked, cautions only if the niqqud changes', async () => {
      const { lookup, typePointed } = lookupOf({ spelling: 'ספר' });
      await outlastPause();
      expect(lookup.pickup).toEqual({ kind: 'choices', downloads: [SEFER] });
      await lookup.pick(SEFER);
      expect(lookup.caution).toBeUndefined();
      typePointed('סֵפֶר');
      expect(lookup.caution).toEqual(listenForSefer);
    });

    test("says what to listen for in the learner's own recording", async () => {
      const { lookup } = lookupOf({ spelling: 'ספר', pointed: 'סֵפֶר' });
      await outlastPause();
      await lookup.pick(SEFER);
      lookup.attachOwn(mine);
      expect(lookup.caution).toEqual(listenForSefer);
    });
  });

  describe('when a stored recording comes back after its removal', () => {
    test('no longer says what to listen for', async () => {
      readingsOf.mockResolvedValue(SEFER_READINGS);
      const stored: Attachment = { kind: 'stored', filename: SEFER.storeAs };
      const { lookup, setAttached } = lookupOf({ spelling: 'ספר', pointed: 'סֵפֶר' }, stored);
      lookup.remove();
      await outlastPause();
      expect(lookup.caution).toBeDefined();
      setAttached(stored);
      expect(lookup.caution).toBeUndefined();
    });
  });

  describe('when asked to look again', () => {
    test('finds a new download, without asking for the readings again', async () => {
      const { lookup, attached } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      expect(attached()).toBeUndefined();

      downloadsOf.mockResolvedValue({ kind: 'found', downloads: [DAG] });
      lookup.lookUp();
      await outlastPause();
      expect(attached()).toEqual(foundAudio(DAG, 'דג'));
      expect(readingsOf).toHaveBeenCalledOnce();
    });
  });

  describe('when an answer comes too late', () => {
    test('ignores what Downloads had for the spelling before', async () => {
      const listing = Promise.withResolvers<Awaited<ReturnType<typeof fetchForvoDownloads>>>();
      downloadsOf.mockReturnValueOnce(listing.promise);
      const { lookup, attached, typeSpelling } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      typeSpelling('דגל');
      await outlastPause();
      listing.resolve({ kind: 'found', downloads: [DAG] });
      await outlastPause();
      expect(fileOf).not.toHaveBeenCalled();
      expect(attached()).toBeUndefined();
      expect(lookup.pickup).toBeUndefined();
    });

    test('ignores a recording found for the spelling before', async () => {
      downloadsOf.mockResolvedValueOnce({ kind: 'found', downloads: [DAG] });
      const file = Promise.withResolvers<File>();
      fileOf.mockReturnValueOnce(file.promise);
      const { attached, typeSpelling } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      expect(fileOf).toHaveBeenCalledOnce();
      typeSpelling('דגל');
      file.resolve(new File([], DAG.storeAs));
      await outlastPause();
      expect(attached()).toBeUndefined();
    });

    test.each([
      ['is read', (file: PromiseWithResolvers<File>) => file.resolve(new File([], DAG.storeAs))],
      ['fails', (file: PromiseWithResolvers<File>) => file.reject(new Error('Oops'))],
    ])("keeps the learner's own recording once the found one %s", async (_, answer) => {
      downloadsOf.mockResolvedValue({ kind: 'found', downloads: [DAG] });
      const file = Promise.withResolvers<File>();
      fileOf.mockReturnValue(file.promise);
      const { lookup, attached } = lookupOf({ spelling: 'דג' });
      await outlastPause();
      expect(fileOf).toHaveBeenCalledOnce();
      lookup.attachOwn(mine);
      answer(file);
      await outlastPause();
      expect(attached()).toBe(mine);
      expect(lookup.pickup).toBeUndefined();
    });
  });

  describe('when there is nothing to look for', () => {
    test.each<[string, string, Attachment | undefined]>([
      ['the spelling is blank', ' ', undefined],
      ['Anki already has the recording', 'דג', { kind: 'stored', filename: DAG.storeAs }],
    ])('asks nothing if %s', async (_, spelling, audio) => {
      const { attached } = lookupOf({ spelling }, audio);
      await outlastPause();
      expect(downloadsOf).not.toHaveBeenCalled();
      expect(readingsOf).not.toHaveBeenCalled();
      expect(attached()).toBe(audio);
    });
  });
});
