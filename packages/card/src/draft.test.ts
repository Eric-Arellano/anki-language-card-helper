import { describe, expect, test } from 'vitest';
import type { Attachment } from './attachments.ts';
import {
  type CardDraft,
  changedBeyondWord,
  copyDraft,
  emptyCardDraft,
  hasChanged,
  isUntouched,
} from './draft.ts';

const image = { kind: 'new', filename: 'paste-a.jpg', blob: new Blob(['jpeg']) } as const;
const recording = {
  kind: 'new',
  filename: 'pronunciation_he_דג.mp3',
  blob: new Blob(['mp3']),
} as const;
const found = { ...recording, foundFor: 'דג' } as const;
const offeredFish = {
  english: 'fish',
  key: 'fish',
  definitions: ['fish'],
  onCard: 'no',
} as const;

function dagDraft(images: Attachment[]): CardDraft {
  const empty = emptyCardDraft();
  return {
    ...empty,
    inputs: {
      ...empty.inputs,
      word: 'דג',
      wordPointed: 'דָּג',
      meanings: [{ english: 'fish' }],
      partOfSpeech: 'other',
    },
    media: { ...empty.media, images },
  };
}

describe('isUntouched', () => {
  test('holds for an empty draft', () => {
    expect(isUntouched(emptyCardDraft())).toBe(true);
  });

  test('fails once anything is typed', () => {
    const empty = emptyCardDraft();
    expect(isUntouched({ ...empty, inputs: { ...empty.inputs, word: 'ד' } })).toBe(false);
  });

  test('ignores a definition until it is on the card', () => {
    const draft = emptyCardDraft();
    draft.inputs.meanings.push(offeredFish);
    expect(isUntouched(draft)).toBe(true);
  });
});

describe('changedBeyondWord', () => {
  test('ignores the word', () => {
    const start = emptyCardDraft();
    const now = emptyCardDraft();
    now.inputs.word = 'דג';
    expect(changedBeyondWord(start, now)).toBe(false);
  });

  test('ignores a definition until it is on the card', () => {
    const now = emptyCardDraft();
    now.inputs.meanings.push(offeredFish);
    expect(changedBeyondWord(emptyCardDraft(), now)).toBe(false);
    expect(changedBeyondWord(now, emptyCardDraft())).toBe(false);
    now.inputs.meanings = [{ ...offeredFish, onCard: 'chosen' }];
    expect(changedBeyondWord(emptyCardDraft(), now)).toBe(true);
  });

  describe('after a change', () => {
    test.each<[string, (draft: CardDraft) => void]>([
      ['to an input', (draft) => (draft.inputs.meanings = [{ english: 'fish' }])],
      ['to an input of another part of speech', (draft) => (draft.inputs.noun.gender = 'm')],
      ['to a textarea', (draft) => (draft.edits.comments = 'freshwater')],
      ['to a tricky form', (draft) => (draft.trickyForms[1].prompt = 'good fish')],
      ['attaching an image', (draft) => draft.media.images.push(image)],
      ['attaching a recording', (draft) => (draft.media.audio.word = recording)],
    ])('is true %s', (_, change) => {
      const now = emptyCardDraft();
      change(now);
      expect(changedBeyondWord(emptyCardDraft(), now)).toBe(true);
    });
  });

  test('is false once what was typed is emptied again', () => {
    const now = emptyCardDraft();
    now.edits.comments = 'freshwater';
    now.trickyForms[0].prompt = 'good fish';
    expect(changedBeyondWord(emptyCardDraft(), now)).toBe(true);
    now.edits.comments = '';
    now.trickyForms[0].prompt = '';
    expect(changedBeyondWord(emptyCardDraft(), now)).toBe(false);
  });

  test('is true without a field that the draft began with', () => {
    const start = emptyCardDraft();
    start.edits.comments = 'freshwater';
    expect(changedBeyondWord(start, emptyCardDraft())).toBe(true);
  });

  describe('with an attachment in both', () => {
    test('is false for the same file', () => {
      const start = dagDraft([image]);
      expect(changedBeyondWord(start, dagDraft([image]))).toBe(false);
    });

    test('is true for another file under the same name', () => {
      const start = dagDraft([image]);
      const other = { ...image, blob: new Blob(['jpeg']) };
      expect(changedBeyondWord(start, dagDraft([other]))).toBe(true);
    });
  });

  describe('with a recording found in Downloads', () => {
    test('is false where the draft began with none', () => {
      const now = emptyCardDraft();
      now.media.audio = { word: found, verbPast: found };
      expect(changedBeyondWord(emptyCardDraft(), now)).toBe(false);
    });

    test('is false where the draft began with it too, as it does once Anki adds the word', () => {
      const start = emptyCardDraft();
      start.media.audio.word = found;
      const now = emptyCardDraft();
      now.media.audio.word = found;
      expect(changedBeyondWord(start, now)).toBe(false);
    });

    test('is true where it replaces the one the draft began with', () => {
      const start = emptyCardDraft();
      start.media.audio.word = { kind: 'stored', filename: 'dag.mp3' };
      const now = emptyCardDraft();
      now.media.audio.word = found;
      expect(changedBeyondWord(start, now)).toBe(true);
    });
  });
});

describe('hasChanged', () => {
  test('is false for the draft it began with', () => {
    expect(hasChanged(emptyCardDraft(), emptyCardDraft())).toBe(false);
  });

  test('is true once the word alone is typed', () => {
    const now = emptyCardDraft();
    now.inputs.word = 'דג';
    expect(hasChanged(emptyCardDraft(), now)).toBe(true);
  });

  test('is true once anything else changes', () => {
    const now = emptyCardDraft();
    now.edits.comments = 'freshwater';
    expect(hasChanged(emptyCardDraft(), now)).toBe(true);
  });
});

describe('copyDraft', () => {
  test('stays as the draft was once the draft is edited', () => {
    const draft = dagDraft([image]);
    const copy = copyDraft(draft);
    draft.inputs.word = 'חתול';
    draft.media.images.pop();
    expect(copy).toEqual(dagDraft([image]));
  });

  test('is no change from the draft, attachments included', () => {
    const draft = dagDraft([image]);
    expect(changedBeyondWord(copyDraft(draft), draft)).toBe(false);
  });
});
