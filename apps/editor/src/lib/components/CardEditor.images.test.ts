// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { kelevNote } from '#tests/real-notes.ts';
import { stubImageDecoding } from '#tests/stub-image-decoding.ts';
import {
  addButton,
  addComment,
  addToDeck,
  addVariant,
  choosePartOfSpeech,
  claudeAnswered,
  dropFiles,
  emptyTransfer,
  fillDag,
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

const VARIANT_1_IMAGES = 'Images for Variant 1: English prompt';

function fileInput() {
  return screen.getByLabelText('Choose files') as HTMLInputElement;
}

describe('CardEditor', () => {
  describe('attaching an image', () => {
    describe('by pasting', () => {
      test('shows it, wherever the focus was', async () => {
        await renderConnectedEditor();
        await pasteImage(input('English meaning'));
        expect((await screen.findByRole('img', { name: 'Attachment 1' })).getAttribute('src')).toBe(
          'blob:preview',
        );
      });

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

      test('keeps one copy of an image pasted twice', async () => {
        await renderConnectedEditor();
        await pasteImage();
        await screen.findByRole('img');
        await pasteImage();
        await new Promise((resolve) => setTimeout(resolve));
        expect(thumbnails()).toHaveLength(1);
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
        expect(screen.getByRole('alert').textContent).toContain('Copy the image');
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

      test('marks the drop zone while a file is over the page', async () => {
        await renderConnectedEditor();
        const zone = fileInput().closest('.border-dashed') as HTMLElement;
        await fireEvent.dragOver(document.body, {
          dataTransfer: { ...emptyTransfer, types: ['Files'] },
        });
        expect(zone.className).toContain('border-sky-400');
        // A real `relatedTarget`, since `fireEvent` leaves it undefined rather than null.
        await fireEvent(document.body, new MouseEvent('dragleave', { bubbles: true }));
        expect(zone.className).not.toContain('border-sky-400');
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

  describe('without an image', () => {
    test('adds, with Images blank', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      expect(await addToDeck(requests)).toMatchObject({ fields: { Images: '' } });
    });
  });

  describe('removing an image', () => {
    test('drops it from the note and frees its preview', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await pasteImage();
      await screen.findByRole('img');

      await fireEvent.click(screen.getByRole('button', { name: 'Remove image 1' }));
      expect(thumbnails()).toEqual([]);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');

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
      expect(requests.at(-1)?.path).toBe('/api/anki/notes');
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

        await fireEvent.click(addButton());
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

  describe('attaching an image to a variant prompt', () => {
    async function renderWithVariants() {
      const requests = await renderConnectedEditor();
      await fillDag();
      await addVariant();
      return requests;
    }

    test('takes a paste while the focus is in the prompt', async () => {
      await renderWithVariants();
      noteField('Variant 1: English prompt').focus();
      await pasteImage(noteField('Variant 1: English prompt'));
      expect(await imagesWidget(VARIANT_1_IMAGES).findByRole('img')).toBeTruthy();
      expect(imagesWidget().queryAllByRole('img')).toEqual([]);
    });

    test('takes a paste after a click anywhere in its block', async () => {
      await renderWithVariants();
      const block = noteField('Variant 1: English prompt').closest('[data-image-field]');
      (block as HTMLElement).focus();
      await pasteImage(document.body);
      expect(await imagesWidget(VARIANT_1_IMAGES).findByRole('img')).toBeTruthy();
    });

    test('leaves a paste from anywhere else to Images', async () => {
      await renderWithVariants();
      await addComment();
      noteField('Comments').focus();
      await pasteImage(noteField('Comments'));
      expect(await imagesWidget().findByRole('img')).toBeTruthy();
      expect(imagesWidget(VARIANT_1_IMAGES).queryAllByRole('img')).toEqual([]);
    });

    test('shows the paste keys only in the widget a paste will go to', async () => {
      await renderWithVariants();
      function showsPasteKeys(label?: string) {
        const keys = imagesWidget(label).getByText(/V$/, { selector: 'kbd' });
        return getComputedStyle(keys).visibility === 'visible';
      }
      await addComment();
      noteField('Comments').focus();
      await waitFor(() => expect(showsPasteKeys()).toBe(true));
      expect(showsPasteKeys(VARIANT_1_IMAGES)).toBe(false);
      noteField('Variant 1: English prompt').focus();
      await waitFor(() => expect(showsPasteKeys(VARIANT_1_IMAGES)).toBe(true));
      expect(showsPasteKeys()).toBe(false);
    });

    test('takes a file dropped on the prompt', async () => {
      await renderWithVariants();
      await dropFiles([png], noteField('Variant 1: English prompt'));
      expect(await imagesWidget(VARIANT_1_IMAGES).findByRole('img')).toBeTruthy();
      expect(imagesWidget().queryAllByRole('img')).toEqual([]);
    });

    describe('without an answer', () => {
      test('warns that no card shows the image, until there is one', async () => {
        await renderWithVariants();
        noteField('Variant 1: English prompt').focus();
        await pasteImage();
        await imagesWidget(VARIANT_1_IMAGES).findByRole('img');
        const warning = /No card shows these images/;
        expect(screen.getByText(warning)).toBeTruthy();
        await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), 'דָּגָה');
        expect(screen.queryByText(warning)).toBeNull();
      });
    });

    test('stores it on adding, then puts it after the prompt under the name Anki used', async () => {
      const stored = 'paste-2ee409c9-1.jpg';
      const requests = await renderConnectedEditor({
        storeMedia: () => Response.json({ filename: stored }),
      });
      await fillDag();
      await addVariant();
      await typeInto(noteField('Variant 1: English prompt'), 'female fish');
      noteField('Variant 1: English prompt').focus();
      await pasteImage();
      await imagesWidget(VARIANT_1_IMAGES).findByRole('img');

      expect(await addToDeck(requests)).toMatchObject({
        fields: { 'Variant 1 prompt': `female fish<div><img src="${stored}"></div>` },
      });
      expect(mediaRequests(requests)).toEqual([
        { method: 'POST', path: '/api/anki/media', body: { filename: FILENAME, data: BASE64 } },
      ]);
    });

    describe('when adding after switching to a part of speech without variants', () => {
      test('neither stores the image nor sends it', async () => {
        const requests = await renderWithVariants();
        noteField('Variant 1: English prompt').focus();
        await pasteImage();
        await imagesWidget(VARIANT_1_IMAGES).findByRole('img');

        await choosePartOfSpeech('Adverb');
        expect(await addToDeck(requests)).toMatchObject({ fields: { 'Variant 1 prompt': '' } });
        expect(mediaRequests(requests)).toEqual([]);
      });

      test('keeps the image for switching back', async () => {
        await renderWithVariants();
        noteField('Variant 1: English prompt').focus();
        await pasteImage();
        await imagesWidget(VARIANT_1_IMAGES).findByRole('img');

        await choosePartOfSpeech('Adverb');
        await choosePartOfSpeech('Other');
        expect(imagesWidget(VARIANT_1_IMAGES).getAllByRole('img')).toHaveLength(1);
      });
    });
  });
});
