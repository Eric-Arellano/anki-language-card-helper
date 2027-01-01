// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { type EntryPick, pickEntry } from '@anki-hebrew/card/entry/entry-pick.ts';
import { NO_CHOICES } from '@anki-hebrew/card/entry/prefill.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { flushSync } from 'svelte';
import { afterEach, describe, expect, test } from 'vitest';
import { createGrammarFields } from './grammar-fields.svelte.ts';

const sefer = realEntry('ספר', 'noun');
// Real but for its gender, which Wiktionary lacks for some nouns.
const withoutGender = { ...sefer, noun: { ...sefer.noun, gender: undefined } };

let stop: () => void = () => {};
afterEach(() => stop());

function start({ entry, inAnki = false }: { entry?: DictionaryEntry; inAnki?: boolean } = {}) {
  const draft = $state(emptyCardDraft());
  let picked: EntryPick | undefined = $state.raw();
  let isInAnki = $state(inAnki);
  function pick(next: DictionaryEntry) {
    const filled = pickEntry($state.snapshot(draft.inputs), next, { onlyBlanks: false });
    draft.inputs = filled.inputs;
    picked = filled.picked;
  }
  if (entry !== undefined) pick(entry);
  let fields!: ReturnType<typeof createGrammarFields>;
  stop = $effect.root(() => {
    fields = createGrammarFields({
      draft,
      lookup: {
        get picked() {
          return picked;
        },
        get choices() {
          return picked?.choices ?? NO_CHOICES;
        },
      },
      isInAnki: () => isInAnki,
    });
  });
  flushSync();
  return {
    fields,
    draft,
    change: (edit: () => void) => {
      edit();
      flushSync();
    },
    pick: (next: DictionaryEntry) => {
      pick(next);
      flushSync();
    },
    decline: () => {
      if (picked !== undefined) picked = { ...picked, declinedForms: ['plural'] };
      flushSync();
    },
    undo: () => {
      if (picked !== undefined) draft.inputs = picked.before;
      picked = undefined;
      flushSync();
    },
    add: () => {
      isInAnki = true;
      flushSync();
    },
  };
}

describe('createGrammarFields', () => {
  test('closes them for an entry that fills in everything, and opens them on a click', () => {
    const { fields } = start({ entry: sefer });
    expect(fields.isOpen).toBe(false);
    fields.toggle();
    expect(fields.isOpen).toBe(true);
    fields.toggle();
    expect(fields.isOpen).toBe(false);
  });

  test('keeps them open once the learner answers, until “Done”', () => {
    const { fields, draft, change } = start({ entry: withoutGender });
    expect(fields.isOpen).toBe(true);
    expect(fields.canClose).toBe(false);
    change(() => {
      draft.inputs.noun.gender = 'm';
    });
    expect(fields.isOpen).toBe(true);
    expect(fields.canClose).toBe(true);
    fields.toggle();
    expect(fields.isOpen).toBe(false);
  });

  test('opens them again for something new', () => {
    const { fields, draft, change } = start({ entry: sefer });
    change(() => {
      draft.inputs.partOfSpeech = 'verb';
    });
    expect(fields.isOpen).toBe(true);
  });

  test('starts again with another pick', () => {
    const { fields, pick, undo } = start({ entry: withoutGender });
    pick(sefer);
    expect(fields.isOpen).toBe(false);
    undo();
    expect(fields.isOpen).toBe(true);
  });

  test('stay open when the learner answers “Neither”, which is the same pick', () => {
    const { fields, decline } = start({ entry: realEntry('כנף', 'noun') });
    fields.toggle();
    decline();
    expect(fields.isOpen).toBe(true);
  });

  describe('for a word filled in by hand', () => {
    test('shows them, even once the word is added, until “Done”', () => {
      const { fields, draft, change, add } = start();
      change(() => {
        draft.inputs.word = 'ספר';
        draft.inputs.partOfSpeech = 'adverb';
      });
      add();
      expect(fields.isOpen).toBe(true);
      fields.toggle();
      change(() => {
        draft.inputs.wordPointed = 'סֵפֶר';
      });
      expect(fields.isOpen).toBe(false);
    });
  });

  describe('for a word from the deck', () => {
    test('shows them only without a part of speech', () => {
      expect(start({ inAnki: true }).fields.isOpen).toBe(true);
      stop();
      expect(start({ entry: sefer, inAnki: true }).fields.isOpen).toBe(false);
    });
  });

  test('shows them for a link to one of them, and not for another link', () => {
    const { fields } = start({ entry: sefer });
    fields.show('comments');
    expect(fields.isOpen).toBe(false);
    fields.show('gender');
    expect(fields.isOpen).toBe(true);
  });
});
