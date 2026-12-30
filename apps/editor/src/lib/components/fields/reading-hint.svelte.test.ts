// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { homographsOf, type SpelledWord } from '@anki-hebrew/card/checks/homographs.ts';
import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchHomographs } from '#lib/api/dictionary.ts';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createReadingHint } from './reading-hint.svelte.ts';

vi.mock('#lib/api/dictionary.ts', () => ({ fetchHomographs: vi.fn() }));

const lookup = {
  match: 'exact' as const,
  candidates: [realEntry('ספר', 'noun'), realEntry('ספר', 'verb')],
  titleHasEntry: true,
};

const book: SpelledWord = {
  word: 'ספר',
  pointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: ['book'],
};
const toCount: SpelledWord = {
  word: 'ספר',
  pointed: 'סָפַר',
  partOfSpeech: 'verb',
  meanings: ['to count'],
};
// Wiktionary has neither, so there is nothing to tell it apart from.
const unknown: SpelledWord = { ...book, pointed: '', meanings: ['a word it lacks'] };

const NOT_A_VERB = 'a noun, not a verb';
const NOT_A_NOUN = 'a verb, not a noun';

let stop: () => void = () => {};

function start({ text, isNewWord = true }: { text?: string; isNewWord?: boolean } = {}) {
  const draft = $state(emptyCardDraft());
  if (text !== undefined) draft.edits.readingHint = text;
  let spelled: SpelledWord | undefined = $state.raw(book);
  let hint!: ReturnType<typeof createReadingHint>;
  stop = $effect.root(() => {
    hint = createReadingHint({ draft, spelledWord: () => spelled, isNewWord });
  });
  flushSync();
  return {
    hint,
    text: () => draft.edits.readingHint,
    type: (typed: string) => {
      draft.edits.readingHint = typed;
      flushSync();
    },
    change: (next: SpelledWord | undefined) => {
      spelled = next;
      flushSync();
    },
  };
}

async function answered() {
  await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
  flushSync();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(fetchHomographs)
    .mockReset()
    .mockImplementation(async (note) => homographsOf(lookup, note));
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('createReadingHint', () => {
  test('drafts a new word’s hint, and has a save wait for it', async () => {
    const { hint, text } = start();
    expect(hint.isPending).toBe(true);
    await answered();
    expect(text()).toBe(NOT_A_VERB);
    expect(hint.isDraft).toBe(true);
    expect(hint.isPending).toBe(false);
  });

  test('holds the draft while a search runs again, then follows the word', async () => {
    const { hint, text, change } = start();
    await answered();
    change(toCount);
    expect(text()).toBe(NOT_A_VERB);
    expect(hint.isPending).toBe(true);
    await answered();
    expect(text()).toBe(NOT_A_NOUN);
  });

  test('takes the draft away while the word needs none, and drafts again once it does', async () => {
    const { hint, text, change } = start();
    await answered();
    change(unknown);
    await answered();
    expect(text()).toBeUndefined();
    expect(hint.isMissing).toBe(false);
    change(book);
    await answered();
    expect(text()).toBe(NOT_A_VERB);
  });

  test('takes the draft away with the word', async () => {
    const { hint, text, change } = start();
    await answered();
    change(undefined);
    expect(text()).toBeUndefined();
    expect(hint.isPending).toBe(false);
  });

  test('leaves what someone else wrote, and has no save wait', async () => {
    const { hint, text, type, change } = start();
    await answered();
    type('קראתי ספר');
    change(toCount);
    expect(hint.isPending).toBe(false);
    await answered();
    expect(text()).toBe('קראתי ספר');
    expect(hint.isDraft).toBe(false);
  });

  test('leaves what was typed before the first answer', async () => {
    const { text, type } = start();
    type('קראתי ספר');
    await answered();
    expect(text()).toBe('קראתי ספר');
  });

  test('leaves a cleared hint blank, until the draft is put back', async () => {
    const { hint, text, type, change } = start();
    await answered();
    type('');
    expect(hint.isMissing).toBe(true);
    change(toCount);
    await answered();
    expect(text()).toBe('');

    type(NOT_A_NOUN);
    change(book);
    await answered();
    expect(text()).toBe(NOT_A_VERB);
  });

  test('follows the word from a restored draft', async () => {
    const { text, change } = start({ text: NOT_A_VERB });
    await answered();
    change(toCount);
    await answered();
    expect(text()).toBe(NOT_A_NOUN);
  });

  describe('for a word from Anki', () => {
    test('leaves a blank hint blank, and has a save wait to know that it is missing', async () => {
      const { hint, text } = start({ text: '', isNewWord: false });
      expect(hint.isPending).toBe(true);
      await answered();
      expect(hint.isPending).toBe(false);
      expect(text()).toBe('');
      expect(hint.isMissing).toBe(true);
    });

    test('has a hint that is the draft follow the word', async () => {
      const { text, change } = start({ text: NOT_A_VERB, isNewWord: false });
      await answered();
      change(toCount);
      await answered();
      expect(text()).toBe(NOT_A_NOUN);
    });
  });

  describe('when the search fails', () => {
    test('says so, and has no save wait', async () => {
      vi.mocked(fetchHomographs).mockRejectedValue(new Error('Oops.'));
      const { hint, text } = start();
      await answered();
      expect(hint.problem?.details).toBe('Error: Oops.');
      expect(hint.isPending).toBe(false);
      expect(hint.isMissing).toBe(false);
      expect(text()).toBeUndefined();
    });

    test('drops a draft that may be another word’s', async () => {
      const { text, change } = start();
      await answered();
      vi.mocked(fetchHomographs).mockRejectedValue(new Error('Oops.'));
      change(toCount);
      await answered();
      expect(text()).toBeUndefined();
    });
  });
});
