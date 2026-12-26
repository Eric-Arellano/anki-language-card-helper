import { describe, expect, test } from 'vitest';
import {
  type CardDraft,
  changedBeyondWord,
  copyDraft,
  emptyCardDraft,
  hasChanged,
  isUntouched,
  type MediaDraft,
  neededName,
  stillNeeded,
} from './draft.ts';

const image = { kind: 'new', filename: 'paste-a.jpg', blob: new Blob(['jpeg']) } as const;
const recording = {
  kind: 'new',
  filename: 'pronunciation_he_דג.mp3',
  blob: new Blob(['mp3']),
} as const;
const found = { ...recording, foundInDownloads: true } as const;

function dagDraft(media: Pick<MediaDraft, 'images' | 'noImage'>): CardDraft {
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
    media: { ...empty.media, ...media },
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

  test('fails once the human says the word has no image', () => {
    const empty = emptyCardDraft();
    expect(isUntouched({ ...empty, media: { ...empty.media, noImage: true } })).toBe(false);
  });
});

describe('stillNeeded', () => {
  test('lists the images after the inputs still blank', () => {
    expect(stillNeeded(emptyCardDraft())).toEqual([
      'word',
      'meanings',
      'partOfSpeech',
      'wordPointed',
      'images',
    ]);
  });

  test('needs only an image once every input is filled', () => {
    expect(stillNeeded(dagDraft({ images: [], noImage: false }))).toEqual(['images']);
  });

  test.each([
    ['an image is attached', { images: [image], noImage: false }],
    ['the human says the word has none', { images: [], noImage: true }],
  ])('needs nothing once %s', (_, media) => {
    expect(stillNeeded(dagDraft(media))).toEqual([]);
  });
});

describe('neededName', () => {
  test.each([
    ['images', 'image'],
    ['meanings', 'English meaning'],
  ] as const)('names %s as %s', (input, name) => {
    expect(neededName(input, emptyCardDraft().inputs)).toBe(name);
  });

  test("names the word by the part of speech's form", () => {
    const { inputs } = emptyCardDraft();
    expect(neededName('wordPointed', { ...inputs, partOfSpeech: 'adjective' })).toBe(
      'masculine singular with niqqud',
    );
  });
});

describe('changedBeyondWord', () => {
  test('ignores the word', () => {
    const start = emptyCardDraft();
    const now = emptyCardDraft();
    now.inputs.word = 'דג';
    expect(changedBeyondWord(start, now)).toBe(false);
  });

  test('ignores a definition until it is checked', () => {
    const now = emptyCardDraft();
    const definition = { english: 'fish', key: 'fish', definitions: ['fish'] };
    now.inputs.meanings.push({ ...definition, checked: false });
    expect(changedBeyondWord(emptyCardDraft(), now)).toBe(false);
    expect(changedBeyondWord(now, emptyCardDraft())).toBe(false);
    now.inputs.meanings = [{ ...definition, checked: true }];
    expect(changedBeyondWord(emptyCardDraft(), now)).toBe(true);
  });

  describe('after a change', () => {
    test.each<[string, (draft: CardDraft) => void]>([
      ['to an input', (draft) => (draft.inputs.meanings = [{ english: 'fish' }])],
      ['to an input of another part of speech', (draft) => (draft.inputs.noun.gender = 'm')],
      ['to a textarea', (draft) => (draft.edits.notes = 'freshwater')],
      ['to the image opt-out', (draft) => (draft.media.noImage = true)],
      ['attaching an image', (draft) => draft.media.images.push(image)],
      ['attaching a recording', (draft) => (draft.media.audio.word = recording)],
    ])('is true %s', (_, change) => {
      const now = emptyCardDraft();
      change(now);
      expect(changedBeyondWord(emptyCardDraft(), now)).toBe(true);
    });
  });

  describe('with an attachment in both', () => {
    test('is false for the same file', () => {
      const start = dagDraft({ images: [image], noImage: false });
      expect(changedBeyondWord(start, dagDraft({ images: [image], noImage: false }))).toBe(false);
    });

    test('is true for another file under the same name', () => {
      const start = dagDraft({ images: [image], noImage: false });
      const other = { ...image, blob: new Blob(['jpeg']) };
      expect(changedBeyondWord(start, dagDraft({ images: [other], noImage: false }))).toBe(true);
    });
  });

  describe('with a recording found in Downloads', () => {
    test('is false where the draft began with none', () => {
      const now = emptyCardDraft();
      now.media.audio = { word: found, verbPast: found };
      expect(changedBeyondWord(emptyCardDraft(), now)).toBe(false);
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
    now.edits.notes = 'freshwater';
    expect(hasChanged(emptyCardDraft(), now)).toBe(true);
  });
});

describe('copyDraft', () => {
  test('stays as the draft was once the draft is edited', () => {
    const draft = dagDraft({ images: [image], noImage: false });
    const copy = copyDraft(draft);
    draft.inputs.word = 'חתול';
    draft.media.images.pop();
    expect(copy).toEqual(dagDraft({ images: [image], noImage: false }));
  });

  test('is no change from the draft, attachments included', () => {
    const draft = dagDraft({ images: [image], noImage: false });
    expect(changedBeyondWord(copyDraft(draft), draft)).toBe(false);
  });
});
