// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { homographsOf, type SpelledWord } from '@anki-hebrew/card/reading-hint/homographs.ts';
import { NO_READING_HINT } from '@anki-hebrew/card/reading-hint/reading-hint.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchHomographs } from '#lib/api/dictionary.ts';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createReadingHint } from './reading-hint.svelte.ts';

vi.mock('#lib/api/dictionary.ts', () => ({ fetchHomographs: vi.fn() }));

const lookup = {
  match: 'exact' as const,
  candidates: [realEntry('ספר', 'noun'), realEntry('ספר', 'verb'), realEntry('ספר', 'noun', 'סַפָּר')],
  titleHasEntry: true,
};

const book: SpelledWord = {
  word: 'ספר',
  wordPointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: ['book'],
};
const toCount: SpelledWord = {
  word: 'ספר',
  wordPointed: 'סָפַר',
  partOfSpeech: 'verb',
  meanings: ['to count'],
};
// Wiktionary has neither, so there is nothing to tell it apart from.
const unknown: SpelledWord = { ...book, wordPointed: '', meanings: ['a word it lacks'] };

// For “book”, and for “book” with the barber unchecked.
const NOT_BARBER = 'a noun, not “barber”';
const NOT_A_VERB = 'a noun, not a verb';
// For “to count”, whose two nouns share a checkbox.
const NOT_A_NOUN = 'a verb, not a noun';

let stop: () => void = () => {};

function start({
  text,
  inAnki,
  isNewWord = true,
}: {
  text?: string;
  inAnki?: string;
  isNewWord?: boolean;
} = {}) {
  const draft = $state(emptyCardDraft());
  if (text !== undefined) draft.edits.readingHint = text;
  const held = inAnki === undefined ? undefined : emptyCardDraft();
  if (held !== undefined) held.edits.readingHint = inAnki;
  let spelled: SpelledWord | undefined = $state.raw(book);
  let hint!: ReturnType<typeof createReadingHint>;
  stop = $effect.root(() => {
    hint = createReadingHint({ draft, held: () => held, spelledWord: () => spelled, isNewWord });
  });
  flushSync();
  return {
    hint,
    text: () => draft.edits.readingHint,
    type: (typed: string) => {
      draft.edits.readingHint = typed;
      flushSync();
    },
    check: (pointed: string, isChecked: boolean) => {
      const part = hint.others?.parts.find(({ readings }) =>
        readings.some((reading) => reading.pointed === pointed),
      );
      if (part === undefined) throw new Error(`No checkbox for ${pointed}`);
      hint.check(part, isChecked);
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
    expect(text()).toBe(NOT_BARBER);
    expect(hint.checked).toEqual(hint.others?.parts);
    expect(hint.isPending).toBe(false);
  });

  test('holds the draft while a search runs again, then follows the word', async () => {
    const { hint, text, change } = start();
    await answered();
    change(toCount);
    expect(text()).toBe(NOT_BARBER);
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
    expect(text()).toBe(NOT_BARBER);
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
    expect(hint.checked).toBeUndefined();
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
    expect(text()).toBe(NOT_BARBER);
  });

  test('follows the word from a restored draft', async () => {
    const { text, change } = start({ text: NOT_BARBER });
    await answered();
    change(toCount);
    await answered();
    expect(text()).toBe(NOT_A_NOUN);
  });

  describe('once the learner unchecks a reading', () => {
    test('leaves it out, and rules it out again once checked', async () => {
      const { text, check } = start();
      await answered();
      check('סַפָּר', false);
      expect(text()).toBe(NOT_A_VERB);
      check('סָפַר', false);
      expect(text()).toBe(NO_READING_HINT);
      check('סַפָּר', true);
      expect(text()).toBe('not “barber”');
    });

    test('keeps it unchecked while the word changes, and checks what is new', async () => {
      const { hint, text, check, change } = start();
      await answered();
      check('סַפָּר', false);
      change({ ...book, meanings: ['novel'] });
      expect(hint.isPending).toBe(true);
      await answered();
      expect(text()).toBe(NOT_A_VERB);
      // “Book” joins the barber's checkbox.
      change(toCount);
      await answered();
      expect(text()).toBe(NOT_A_NOUN);
    });

    test('keeps it unchecked while the word has no list for a moment', async () => {
      const { text, check, change } = start();
      await answered();
      check('סַפָּר', false);
      change(unknown);
      await answered();
      change(book);
      await answered();
      expect(text()).toBe(NOT_A_VERB);
    });

    test('reads what is unchecked from a restored hint, and the word can still change', async () => {
      const { hint, text, change } = start({ text: NOT_A_VERB });
      await answered();
      expect(hint.checked?.map(({ says }) => says.kind)).toEqual(['partOfSpeech']);
      change({ ...book, meanings: ['novel'] });
      await answered();
      expect(text()).toBe(NOT_A_VERB);
    });
  });

  describe('in place of a hint that the learner typed', () => {
    test('offers the hint without what they had unchecked', async () => {
      const { hint, type, check } = start();
      await answered();
      check('סַפָּר', false);
      type('קראתי ספר');
      expect(hint.draft).toBe(NOT_A_VERB);
    });

    test('offers the whole hint if they had unchecked everything', async () => {
      const { hint, type, check } = start();
      await answered();
      check('סַפָּר', false);
      check('סָפַר', false);
      type('קראתי ספר');
      expect(hint.draft).toBe(NOT_BARBER);
    });
  });

  describe('with no hint chosen', () => {
    test('counts as decided, and as neither missing nor the draft', async () => {
      const { hint, type } = start();
      await answered();
      type(NO_READING_HINT);
      expect(hint.isDeclined).toBe(true);
      expect(hint.isMissing).toBe(false);
      expect(hint.checked).toEqual([]);
      expect(hint.isShown).toBe(true);
    });

    test('goes away, with the section, once the word needs no hint', async () => {
      const { hint, text, type, change } = start();
      await answered();
      type(NO_READING_HINT);
      change(unknown);
      await answered();
      expect(text()).toBeUndefined();
      expect(hint.isShown).toBe(false);
    });

    test('is left as Anki holds it when the word opens', async () => {
      const { hint, text } = start({
        text: NO_READING_HINT,
        inAnki: NO_READING_HINT,
        isNewWord: false,
      });
      await answered();
      expect(text()).toBe(NO_READING_HINT);
      expect(hint.isDeclined).toBe(true);
    });

    test('is left as Anki holds it on a word that needs no hint, which shows no section', async () => {
      const { hint, text, change } = start({
        text: NO_READING_HINT,
        inAnki: NO_READING_HINT,
        isNewWord: false,
      });
      change(unknown);
      await answered();
      expect(text()).toBe(NO_READING_HINT);
      expect(hint.isShown).toBe(false);
    });
  });

  describe('the section', () => {
    test('shows once the word has another reading, and holds while a search runs again', async () => {
      const { hint, change } = start();
      expect(hint.isShown).toBe(false);
      await answered();
      expect(hint.isShown).toBe(true);
      change(unknown);
      expect(hint.isShown).toBe(true);
      await answered();
      expect(hint.isShown).toBe(false);
    });

    test('stays for a hint of the learner’s that is no longer needed, even as it is cleared', async () => {
      const { hint, type, change } = start();
      await answered();
      type('קראתי ספר');
      change(unknown);
      await answered();
      expect(hint.isShown).toBe(true);
      type('');
      await answered();
      expect(hint.isShown).toBe(true);
    });

    test('shows a restored hint before the first answer', () => {
      expect(start({ text: 'קראתי ספר' }).hint.isShown).toBe(true);
    });

    test('shows a hint that Anki holds, even once the app takes it away', async () => {
      const { hint, text, change } = start({
        text: NOT_BARBER,
        inAnki: NOT_BARBER,
        isNewWord: false,
      });
      await answered();
      change(unknown);
      await answered();
      expect(text()).toBeUndefined();
      expect(hint.isShown).toBe(true);
    });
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
      const { text, change } = start({ text: NOT_BARBER, isNewWord: false });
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
      expect(hint.isShown).toBe(true);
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
