import { realField, realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { type CardDraft, emptyCardDraft, type MediaDraft } from '../draft.ts';
import { meaningsToAnkiFieldHtml } from '../meanings/html.ts';
import { blankTrickyForm } from '../tricky-forms.ts';
import { draftFromNote } from './from-note.ts';
import { attachmentsToStore, noteFields, noteToSave } from './to-note.ts';

const blankFields = Object.fromEntries(fieldNames.map((name) => [name, '']));

describe('noteFields', () => {
  test('sends what composition gives each field, and every other field blank', () => {
    expect(
      noteFields({ composed: { word: 'דג', gender: 'm' }, edits: {}, shownFields: [] }),
    ).toEqual({ ...blankFields, Word: 'דג', Gender: 'm' });
  });

  describe('for a shown field the learner edited', () => {
    test('sends the edit over what composition gives it, with each new line as a <br>', () => {
      expect(
        noteFields({
          composed: { forms: 'plural: דָּגִים' },
          edits: { forms: 'feminine: דָּגָה\nmasculine plural: דָּגִים' },
          shownFields: ['forms'],
        }),
      ).toEqual({ ...blankFields, Forms: 'feminine: דָּגָה<br>masculine plural: דָּגִים' });
    });
  });

  describe('for a hidden field the learner edited', () => {
    test('ignores the edit', () => {
      expect(
        noteFields({
          composed: { forms: 'plural: דָּגִים' },
          edits: { forms: 'feminine: דָּגָה' },
          shownFields: ['comments'],
        }),
      ).toEqual({ ...blankFields, Forms: 'plural: דָּגִים' });
    });
  });

  describe('with media', () => {
    const requested = 'paste-997ad7d7a4d8a304cb811c9453e72c85a2fe5437.jpg';
    const stored = 'paste-997ad7d7a4d8a304cb811c9453e72c85a2fe5437-1.jpg';
    const image = { kind: 'new', filename: requested, blob: new Blob(['jpeg']) } as const;
    const imageHtml = `<div><img src="${stored}"></div>`;
    const storedAs = new Map([[requested, stored]]);

    function media(changes: Partial<MediaDraft>): MediaDraft {
      return { ...emptyCardDraft().media, ...changes };
    }

    test('fills Images, which is never shown, with the names Anki used', () => {
      expect(
        noteFields({
          composed: {},
          edits: {},
          shownFields: [],
          media: media({ images: [image, image] }),
          storedAs,
        }),
      ).toEqual({ ...blankFields, Images: `${imageHtml}${imageHtml}` });
    });

    test("puts a tricky form prompt's images after its text", () => {
      expect(
        noteFields({
          composed: {},
          edits: {},
          shownFields: [],
          trickyForms: [{ prompt: 'female dog', answer: 'כַּלְבָּה', images: [image] }],
          storedAs,
        }),
      ).toEqual({
        ...blankFields,
        'Tricky form 1 prompt': `female dog${imageHtml}`,
        'Tricky form 1 answer': 'כַּלְבָּה',
      });
    });

    test('lets a tricky form prompt be only an image', () => {
      expect(
        noteFields({
          composed: {},
          edits: {},
          shownFields: [],
          trickyForms: [blankTrickyForm(), { ...blankTrickyForm(), images: [image] }],
          storedAs,
        }),
      ).toEqual({ ...blankFields, 'Tricky form 2 prompt': imageHtml });
    });

    test('fills Audio with a sound under the name Anki used', () => {
      const recording = {
        kind: 'new',
        filename: 'pronunciation_he_דג.mp3',
        blob: new Blob(['mp3']),
      } as const;
      expect(
        noteFields({
          composed: {},
          edits: {},
          shownFields: [],
          media: media({ audio: { word: recording, verbPast: undefined } }),
          storedAs: new Map([[recording.filename, 'pronunciation_he_דג-1.mp3']]),
        }),
      ).toEqual({ ...blankFields, Audio: '[sound:pronunciation_he_דג-1.mp3]' });
    });

    describe("with a verb's past recorded", () => {
      const audio = {
        word: { kind: 'stored', filename: 'pronunciation_he_ללכת.mp3' },
        verbPast: { kind: 'stored', filename: 'pronunciation_he_הלך.mp3' },
      } as const;

      test("fills Audio with the word's and then the past's", () => {
        expect(
          noteFields({
            composed: {},
            edits: {},
            shownFields: [],
            withVerbPast: true,
            media: media({ audio }),
          }),
        ).toEqual({
          ...blankFields,
          Audio: '[sound:pronunciation_he_ללכת.mp3][sound:pronunciation_he_הלך.mp3]',
        });
      });

      test("leaves the past's out while the note holds no past", () => {
        expect(
          noteFields({ composed: {}, edits: {}, shownFields: [], media: media({ audio }) }),
        ).toEqual({ ...blankFields, Audio: '[sound:pronunciation_he_ללכת.mp3]' });
      });
    });

    describe('when a file is already in Anki', () => {
      test('uses the name Anki holds it under', () => {
        expect(
          noteFields({
            composed: {},
            edits: {},
            shownFields: [],
            media: media({
              images: [{ kind: 'stored', filename: 'synagogue.JPG' }],
              audio: {
                word: { kind: 'stored', filename: 'pronunciation_he_בית_כנסת.mp3' },
                verbPast: undefined,
              },
            }),
          }),
        ).toEqual({
          ...blankFields,
          Images: '<div><img src="synagogue.JPG"></div>',
          Audio: '[sound:pronunciation_he_בית_כנסת.mp3]',
        });
      });
    });

    describe('when a file was never stored', () => {
      test('throws, rather than send a name Anki may not have', () => {
        expect(() =>
          noteFields({
            composed: {},
            edits: {},
            shownFields: [],
            media: media({ images: [image] }),
          }),
        ).toThrow(`${requested} was never stored`);
      });
    });
  });
});

describe('attachmentsToStore', () => {
  const first = { kind: 'new', filename: 'paste-a.jpg', blob: new Blob(['a']) } as const;
  const second = { kind: 'new', filename: 'paste-b.jpg', blob: new Blob(['b']) } as const;
  const media: MediaDraft = {
    ...emptyCardDraft().media,
    images: [first],
  };

  const noTrickyForms = { trickyForms: [], withVerbPast: false };

  test('gives each file once, wherever else the note holds it', () => {
    expect(
      attachmentsToStore(media, {
        trickyForms: [
          { ...blankTrickyForm(), images: [second] },
          { ...blankTrickyForm(), images: [first] },
        ],
        withVerbPast: false,
      }),
    ).toEqual([first, second]);
  });

  test('gives the audio too', () => {
    const recording = {
      kind: 'new',
      filename: 'pronunciation_he_דג.mp3',
      blob: new Blob(['mp3']),
    } as const;
    expect(
      attachmentsToStore(
        { ...media, audio: { word: recording, verbPast: undefined } },
        noTrickyForms,
      ),
    ).toEqual([first, recording]);
  });

  test("gives the past's recording only while the note holds a past", () => {
    const verbPast = {
      kind: 'new',
      filename: 'pronunciation_he_הלך.mp3',
      blob: new Blob(['mp3']),
    } as const;
    const withPast = { ...media, audio: { word: undefined, verbPast } };
    expect(attachmentsToStore(withPast, { ...noTrickyForms, withVerbPast: true })).toEqual([
      first,
      verbPast,
    ]);
    expect(attachmentsToStore(withPast, noTrickyForms)).toEqual([first]);
  });

  test('leaves out what Anki already holds', () => {
    const held = { kind: 'stored', filename: 'tabby-cat.jpg' } as const;
    expect(
      attachmentsToStore(
        {
          ...media,
          images: [held, first],
          audio: { word: { kind: 'stored', filename: 'a.mp3' }, verbPast: undefined },
        },
        noTrickyForms,
      ),
    ).toEqual([first]);
  });
});

describe('noteToSave', () => {
  const held = realNote('כלב');
  const loaded = draftFromNote(held);
  const draft = { ...loaded, inputs: { ...loaded.inputs, partOfSpeech: 'noun' } } as const;
  const image = { kind: 'new', filename: 'paste-a.jpg', blob: new Blob(['a']) } as const;

  test('composes a new word that still has no picture', () => {
    const { attachments, fieldsWith } = noteToSave({
      ...draft,
      trickyForms: [{ ...draft.trickyForms[0], images: [] }, blankTrickyForm()],
      media: emptyCardDraft().media,
    });
    expect(attachments).toEqual([]);
    expect(fieldsWith(new Map())).toEqual({
      ...held,
      Images: '',
      Audio: '',
      'Tricky form 1 prompt': 'female dog',
      'Answer pointed': `${realField('כלב', 'Word pointed')} טוֹב`,
      'Part of speech': 'noun',
      Forms: 'feminine: כַּלְבָּה<br>masculine plural: כְּלָבִים<br>feminine plural: כְּלָבוֹת',
    });
  });

  test('gives each new file to store, and fills its field with the name Anki used', () => {
    const { attachments, fieldsWith } = noteToSave({
      ...draft,
      media: { ...emptyCardDraft().media, images: [image] },
    });
    expect(attachments).toEqual([image]);
    expect(fieldsWith(new Map([['paste-a.jpg', 'paste-a-1.jpg']])).Images).toBe(
      '<div><img src="paste-a-1.jpg"></div>',
    );
  });

  test('leaves out the tricky forms while the part of speech hides them', () => {
    const trickyForm = { prompt: 'female dog', answer: 'כַּלְבָּה', images: [image] };
    const { attachments, fieldsWith } = noteToSave({
      ...draft,
      inputs: { ...draft.inputs, partOfSpeech: 'adverb' },
      trickyForms: [trickyForm, trickyForm],
    });
    expect(attachments).toEqual([]);
    expect(fieldsWith(new Map())).toMatchObject({
      'Tricky form 1 prompt': '',
      'Tricky form 1 answer': '',
      'Tricky form 2 prompt': '',
      'Tricky form 2 answer': '',
    });
  });

  test('bolds the word in each example', () => {
    const examples = [{ hebrew: 'כלב גדול', english: 'a big dog' }];
    expect(noteToSave({ ...draft, examples }).fieldsWith(new Map()).Examples).toBe(
      '<bdi lang="he"><b>כלב</b> גדול</bdi><span class="sep"> — </span><span lang="en">a big dog</span>',
    );
  });

  test('bolds a form typed into Forms', () => {
    const im: CardDraft = {
      ...emptyCardDraft(),
      inputs: {
        ...emptyCardDraft().inputs,
        word: 'עם',
        meanings: [{ english: 'with' }],
        partOfSpeech: 'preposition',
      },
      edits: { ...emptyCardDraft().edits, forms: 'me: אִתִּי' },
      examples: [{ hebrew: 'בוא איתי', english: 'come with me' }],
    };
    expect(noteToSave(im).fieldsWith(new Map()).Examples).toBe(
      '<bdi lang="he">בוא <b>איתי</b></bdi><span class="sep"> — </span><span lang="en">come with me</span>',
    );
  });

  test('names the deck’s other words beside the meaning', () => {
    const otherWords = new Map([['dog', ['כַּלְבָּה']]]);
    expect(noteToSave(draft).fieldsWith(new Map(), otherWords).Meanings).toBe(
      meaningsToAnkiFieldHtml([{ english: 'dog' }], otherWords),
    );
  });

  test('keeps the Writing hint Anki holds, which the form doesn’t show', () => {
    const ima = realNote('אמא');
    expect(noteToSave(draftFromNote(ima), ima).fieldsWith(new Map())['Writing hint']).toBe(
      realField('אמא', 'Writing hint'),
    );
  });

  describe('while a required input is missing', () => {
    test('fills no field from the inputs', () => {
      const { inputs } = draft;
      expect(
        noteToSave({ ...emptyCardDraft(), inputs: { ...inputs, word: '' } }).fieldsWith(new Map()),
      ).toEqual(blankFields);
    });
  });
});
