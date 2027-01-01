// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { kelevNote } from '#tests/real-notes.ts';
import { stubImageDecoding } from '#tests/stub-image-decoding.ts';
import {
  addComment,
  addToDeck,
  checkTrickyForm,
  choosePartOfSpeech,
  claudeAnswered,
  clickAdd,
  dropFiles,
  emptyTransfer,
  fillDag,
  fillShulchan,
  imagesWidget,
  input,
  noteField,
  png,
  renderConnectedEditor,
  typeInto,
} from './testing/editor-page.ts';
import { addRequests, mediaRequests } from './testing/requests-made.ts';

// `printf 'jpeg bytes' | shasum`, since the stub's every image encodes to those bytes.
const FILENAME = 'paste-2ee409c930850cda2ff3a3f17c6e40a3ffa2dd60.jpg';
const BASE64 = btoa('jpeg bytes');

beforeEach(() => {
  stubImageDecoding();
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

async function pasteImage(target: Element | Window = window) {
  await fireEvent.paste(target, {
    clipboardData: {
      items: [{ kind: 'file', type: png.type, getAsFile: () => png }],
    },
  });
}

function thumbnails() {
  return screen.queryAllByRole('img');
}

const TRICKY_FORM_1_IMAGES = 'Images for Tricky form 1: English prompt';

function fileInput() {
  return screen.getByLabelText('Choose files') as HTMLInputElement;
}

describe('CardEditor', () => {
  describe('attaching an image', () => {
    describe('by pasting', () => {
      test('keeps the image out of a text field', async () => {
        await renderConnectedEditor();
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.assign(event, {
          clipboardData: { items: [{ kind: 'file', type: png.type, getAsFile: () => png }] },
        });
        input('English meaning').dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        await screen.findByRole('img');
      });

      test('leaves a paste without an image alone', async () => {
        await renderConnectedEditor();
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.assign(event, {
          clipboardData: { items: [{ kind: 'string', type: 'text/plain' }] },
        });
        input('English meaning').dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
      });
    });

    describe('by dropping', () => {
      test('takes a file anywhere on the page', async () => {
        await renderConnectedEditor();
        await dropFiles([png]);
        expect(await screen.findByRole('img')).toBeTruthy();
      });

      test('refuses a drop that carries only a URL', async () => {
        await renderConnectedEditor();
        await fireEvent.drop(document.body, {
          dataTransfer: { ...emptyTransfer, types: ['text/uri-list'] },
        });
        expect(screen.getByRole('alert').textContent).toBe(
          'The page you dragged from sent only a link, not the image. Copy the image, then paste it here.',
        );
        expect(thumbnails()).toEqual([]);
      });

      test('leaves a link dropped on a text field to the field', async () => {
        await renderConnectedEditor();
        const event = new Event('drop', { bubbles: true, cancelable: true });
        Object.assign(event, {
          dataTransfer: { ...emptyTransfer, types: ['text/uri-list', 'text/plain'] },
        });
        input('English meaning').dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(screen.queryByRole('alert')).toBeNull();
      });
    });

    describe('by picking', () => {
      test('resets the input, so the same file can be picked again', async () => {
        await renderConnectedEditor();
        const picker = fileInput();
        Object.defineProperty(picker, 'files', { value: [png], configurable: true });
        const reset = vi.spyOn(picker, 'value', 'set');
        await fireEvent.change(picker);
        await screen.findByRole('img');
        expect(reset).toHaveBeenCalledWith('');
      });
    });

    describe('when the browser cannot decode the file', () => {
      test('says which file, and attaches the rest', async () => {
        await renderConnectedEditor();
        vi.stubGlobal('createImageBitmap', async (file: File) => {
          if (file.name === 'notes.pdf') throw new Error('undecodable');
          return { width: 10, height: 10, close: () => {} };
        });
        const pdf = new File(['pdf'], 'notes.pdf', { type: 'application/pdf' });
        await dropFiles([pdf, png]);
        expect((await screen.findByRole('alert')).textContent).toBe(
          "The card helper can't read notes.pdf as an image. Choose another image.",
        );
        expect(thumbnails()).toHaveLength(1);
      });
    });
  });

  describe('attaching to a note that has an image', () => {
    test('keeps that one first', async () => {
      await renderConnectedEditor({}, kelevNote({ Images: '<img src="dog-on-a-beach.jpg">' }));
      const held = await imagesWidget().findByRole('img');
      await dropFiles([png]);
      const added = await imagesWidget().findByRole('img', { name: 'Attachment 2' });
      expect(imagesWidget().getAllByRole('img')).toEqual([held, added]);
    });
  });

  describe('removing an image', () => {
    test('drops it from the note', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await pasteImage();
      await screen.findByRole('img');

      await fireEvent.click(screen.getByRole('button', { name: 'Remove image 1' }));
      expect(thumbnails()).toEqual([]);

      expect(await addToDeck(requests)).toMatchObject({ fields: { Images: '' } });
      expect(mediaRequests(requests)).toEqual([]);
    });
  });

  describe('opening a note whose Images names one file twice', () => {
    // Anki's own editor can leave one pasted image twice in a field.
    const stored = 'dog-on-a-beach.jpg';
    const twice = kelevNote({ Images: `<img src="${stored}"><img src="${stored}">` });

    function sources() {
      return imagesWidget()
        .getAllByRole('img')
        .map((image) => image.getAttribute('src'));
    }

    test('shows both, and removing one leaves the other', async () => {
      await renderConnectedEditor({}, twice);
      await waitFor(() => expect(sources()).toEqual(['blob:preview', 'blob:preview']));

      await fireEvent.click(screen.getByRole('button', { name: 'Remove image 2' }));
      expect(sources()).toEqual(['blob:preview']);
      expect(URL.revokeObjectURL).toHaveBeenCalledOnce();
    });
  });

  describe('adding with an image', () => {
    test('stores it, then fills Images with the name Anki used', async () => {
      const stored = 'paste-2ee409c9-1.jpg';
      const requests = await renderConnectedEditor({
        storeMedia: () => Response.json({ filename: stored }),
      });
      await fillDag();
      await pasteImage();
      await screen.findByRole('img');

      expect(mediaRequests(requests)).toEqual([]);
      expect(await addToDeck(requests)).toMatchObject({
        fields: { Images: `<div><img src="${stored}"></div>` },
      });
      expect(mediaRequests(requests)).toEqual([
        {
          method: 'POST',
          path: '/api/anki/media',
          body: { filename: FILENAME, data: BASE64 },
        },
      ]);
      const writes = requests.filter(({ method }) => method === 'POST');
      expect(writes.at(-1)?.path).toBe('/api/anki/notes');
    });

    describe('when storing fails', () => {
      test('says so and never adds the note', async () => {
        const requests = await renderConnectedEditor({
          storeMedia: () =>
            Response.json({ details: 'collection is not available' }, { status: 502 }),
        });
        await fillDag();
        await pasteImage();
        await screen.findByRole('img');

        await clickAdd();
        await claudeAnswered();
        await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
        await waitFor(() =>
          expect(screen.getByRole('alert').textContent).toBe(
            `Anki couldn't add this word. ${APP_BUG_MESSAGE}`,
          ),
        );
        expect(addRequests(requests)).toEqual([]);
      });
    });
  });

  describe('attaching an image to a tricky form prompt', () => {
    async function renderWithTrickyForms() {
      const requests = await renderConnectedEditor();
      await fillShulchan();
      await checkTrickyForm();
      return requests;
    }

    test('takes a paste after a click anywhere in its block', async () => {
      await renderWithTrickyForms();
      const block = noteField('Tricky form 1: English prompt').closest('[data-image-field]');
      (block as HTMLElement).focus();
      await pasteImage(document.body);
      expect(await imagesWidget(TRICKY_FORM_1_IMAGES).findByRole('img')).toBeTruthy();
    });

    test('leaves a paste from anywhere else to Images', async () => {
      await renderWithTrickyForms();
      await addComment();
      noteField('Comments').focus();
      await pasteImage(noteField('Comments'));
      expect(await imagesWidget().findByRole('img')).toBeTruthy();
      expect(createImageBitmap).toHaveBeenCalledOnce();
    });

    test('shows the paste keys only in the widget a paste will go to', async () => {
      await renderWithTrickyForms();
      function showsPasteKeys(label?: string) {
        const keys = imagesWidget(label).getByText(/V$/, { selector: 'kbd' });
        return getComputedStyle(keys).visibility === 'visible';
      }
      await addComment();
      noteField('Comments').focus();
      await waitFor(() => expect(showsPasteKeys()).toBe(true));
      expect(showsPasteKeys(TRICKY_FORM_1_IMAGES)).toBe(false);
      noteField('Tricky form 1: English prompt').focus();
      await waitFor(() => expect(showsPasteKeys(TRICKY_FORM_1_IMAGES)).toBe(true));
      expect(showsPasteKeys()).toBe(false);
    });

    test('takes a file dropped on the prompt', async () => {
      await renderWithTrickyForms();
      await dropFiles([png], noteField('Tricky form 1: English prompt'));
      expect(await imagesWidget(TRICKY_FORM_1_IMAGES).findByRole('img')).toBeTruthy();
      expect(createImageBitmap).toHaveBeenCalledOnce();
    });

    describe('without an answer', () => {
      test('warns that no card shows the image, until there is one', async () => {
        await renderWithTrickyForms();
        await typeInto(noteField('Tricky form 1: Hebrew answer, with niqqud'), '');
        noteField('Tricky form 1: English prompt').focus();
        await pasteImage();
        await imagesWidget(TRICKY_FORM_1_IMAGES).findByRole('img');
        const warning = /Anki won't make a card with these images/;
        expect(screen.getByText(warning)).toBeTruthy();
        await typeInto(noteField('Tricky form 1: Hebrew answer, with niqqud'), 'שֻׁלְחָנוֹת טוֹבִים');
        expect(screen.queryByText(warning)).toBeNull();
      });
    });

    test('stores it on adding, then puts it after the prompt under the name Anki used', async () => {
      const stored = 'paste-2ee409c9-1.jpg';
      const requests = await renderConnectedEditor({
        storeMedia: () => Response.json({ filename: stored }),
      });
      await fillShulchan();
      await checkTrickyForm();
      noteField('Tricky form 1: English prompt').focus();
      await pasteImage();
      await imagesWidget(TRICKY_FORM_1_IMAGES).findByRole('img');

      expect(await addToDeck(requests)).toMatchObject({
        fields: { 'Tricky form 1 prompt': `good tables<div><img src="${stored}"></div>` },
      });
      expect(mediaRequests(requests)).toEqual([
        { method: 'POST', path: '/api/anki/media', body: { filename: FILENAME, data: BASE64 } },
      ]);
    });

    describe('when adding after switching to a part of speech without tricky forms', () => {
      test('neither stores the image nor sends it', async () => {
        const requests = await renderWithTrickyForms();
        noteField('Tricky form 1: English prompt').focus();
        await pasteImage();
        await imagesWidget(TRICKY_FORM_1_IMAGES).findByRole('img');

        await choosePartOfSpeech('Adverb');
        expect(await addToDeck(requests)).toMatchObject({ fields: { 'Tricky form 1 prompt': '' } });
        expect(mediaRequests(requests)).toEqual([]);
      });

      test('keeps the image for switching back', async () => {
        await renderWithTrickyForms();
        noteField('Tricky form 1: English prompt').focus();
        await pasteImage();
        await imagesWidget(TRICKY_FORM_1_IMAGES).findByRole('img');

        await choosePartOfSpeech('Adverb');
        await choosePartOfSpeech('Noun');
        expect(imagesWidget(TRICKY_FORM_1_IMAGES).getAllByRole('img')).toHaveLength(1);
      });
    });
  });
});
