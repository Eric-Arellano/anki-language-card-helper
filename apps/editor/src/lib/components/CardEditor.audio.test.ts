// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { RECORDINGS_PAGE_URL } from '#lib/site.ts';
import { stubImageDecoding } from '#tests/stub-image-decoding.ts';
import {
  addToDeck,
  addVariant,
  audioWidget,
  choosePreposition,
  dropFiles,
  emptyTransfer,
  fillDag,
  fillInputs,
  fillVerb,
  imagesWidget,
  input,
  noteField,
  png,
  renderConnectedEditor,
  renderEditor,
  typeInto,
} from './testing/editor-page.ts';
import { mediaRequests } from './testing/requests-made.ts';
import { stubAddon } from './testing/stub-addon.ts';

const FILENAME = 'pronunciation_he_דג.mp3';
const mp3 = new File(['mp3 bytes'], FILENAME, { type: 'audio/mpeg' });
const READ_ALOUD = 'Without a recording, Anki will read the word aloud.';

beforeEach(() => {
  stubImageDecoding();
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
});

// Its name says nothing of which form it is, so only where it lands can.
const OTHER = new File(['other'], 'other.mp3', { type: 'audio/mpeg' });
const LALECHET = new File(['infinitive'], 'pronunciation_he_ללכת.mp3', { type: 'audio/mpeg' });
const HALACH = new File(['past'], 'pronunciation_he_הלך.mp3', { type: 'audio/mpeg' });

async function fillLalechet() {
  await fillInputs({ word: 'ללכת', pointed: 'לָלֶכֶת', gloss: 'to go' });
  await fillVerb("pa'al", '', 'הלך');
  await choosePreposition('to go', 'None');
}

function box(name: 'Infinitive audio' | 'Past audio') {
  return screen.getByRole('group', { name });
}

function howToLinks() {
  return screen.queryAllByRole('link', { name: 'How to get a recording' });
}

function attachedIn(name: 'Audio' | 'Infinitive audio' | 'Past audio') {
  return audioWidget(name).queryByLabelText('Recording')?.nextElementSibling?.textContent;
}

function player() {
  return screen.queryByLabelText('Recording') as HTMLAudioElement | null;
}

describe('CardEditor', () => {
  describe('attaching audio', () => {
    describe('by dropping', () => {
      test('plays it and names it, and attaches no image', async () => {
        await renderConnectedEditor();
        await dropFiles([mp3]);
        expect(player()?.getAttribute('src')).toBe('blob:recording');
        expect(audioWidget().getByText(FILENAME)).toBeTruthy();
        expect(audioWidget().queryByText('from Downloads')).toBeNull();
        expect(createImageBitmap).not.toHaveBeenCalled();
        expect(screen.queryByRole('alert')).toBeNull();
      });

      test('takes it even on a variant prompt', async () => {
        await renderConnectedEditor();
        await fillDag();
        await addVariant();
        await dropFiles([mp3], noteField('Variant 1: English prompt'));
        expect(player()).not.toBeNull();
      });

      test('sorts the audio from the images in one drop', async () => {
        await renderConnectedEditor();
        await dropFiles([png, mp3]);
        expect(await imagesWidget().findByRole('img')).toBeTruthy();
        expect(createImageBitmap).toHaveBeenCalledExactlyOnceWith(png);
        expect(player()).not.toBeNull();
      });
    });

    describe('by pasting', () => {
      test('plays it, and attaches no image', async () => {
        await renderConnectedEditor();
        await fireEvent.paste(window, {
          clipboardData: { items: [{ kind: 'file', type: mp3.type, getAsFile: () => mp3 }] },
        });
        expect(player()).not.toBeNull();
        expect(createImageBitmap).not.toHaveBeenCalled();
      });
    });

    describe('by picking', () => {
      test('plays it, and keeps the focus in the box, though its picker is gone', async () => {
        await renderConnectedEditor();
        const picker = screen.getByLabelText('Choose file') as HTMLInputElement;
        picker.focus();
        Object.defineProperty(picker, 'files', { value: [mp3], configurable: true });
        await fireEvent.change(picker);
        expect(player()).not.toBeNull();
        expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Audio' }));
      });
    });

    describe('when it is not an MP3', () => {
      test('refuses it, naming the file', async () => {
        await renderConnectedEditor();
        await dropFiles([new File(['ogg'], 'a.ogg', { type: 'audio/ogg' })]);
        expect(audioWidget().getByRole('alert').textContent).toBe(
          "The card helper only takes MP3 recordings, and a.ogg isn't an MP3.",
        );
        expect(player()).toBeNull();
      });
    });

    describe('when several recordings come at once', () => {
      test.each([
        ['of any name', OTHER],
        ['of the same word', new File(['again'], 'pronunciation_he_דג (1).mp3')],
      ])('refuses them all, %s', async (_, second) => {
        await renderConnectedEditor();
        await fillDag();
        await dropFiles([mp3, second]);
        expect(audioWidget().getByRole('alert').textContent).toBe(
          'Attach one recording at a time.',
        );
        expect(player()).toBeNull();
      });
    });
  });

  describe('without audio', () => {
    test('says that Anki reads the word aloud, until a recording is attached', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, with niqqud'), 'דָּג');
      expect(screen.getByText(READ_ALOUD)).toBeTruthy();
      await dropFiles([mp3]);
      expect(screen.queryByText(READ_ALOUD)).toBeNull();
    });
  });

  describe('with Listening off', () => {
    test('says what niqqud or a recording brings, without a Listening card', async () => {
      stubAddon();
      renderEditor({ cardTypesOff: ['Listening'] });
      await typeInto(input('Hebrew word, without niqqud'), 'דג');
      expect(
        audioWidget().getByText(
          'To hear the word on your cards, attach a recording or type the word with niqqud.',
        ),
      ).toBeTruthy();
    });
  });

  describe('the link to how to get a recording', () => {
    test('leads to the site until a recording is attached', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(howToLinks().map((link) => link.getAttribute('href'))).toEqual([RECORDINGS_PAGE_URL]);
      await dropFiles([mp3]);
      expect(howToLinks()).toEqual([]);
    });

    test("shows once for a verb's two boxes", async () => {
      await renderConnectedEditor();
      await fillLalechet();
      expect(howToLinks()).toHaveLength(1);
    });
  });

  describe('removing the audio', () => {
    test('drops it from the note', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await dropFiles([mp3]);
      await fireEvent.click(screen.getByRole('button', { name: 'Remove audio' }));
      expect(player()).toBeNull();
      expect(await addToDeck(requests)).toMatchObject({ fields: { Audio: '' } });
      expect(mediaRequests(requests)).toEqual([]);
    });
  });

  describe('for a verb with an infinitive', () => {
    test('offers a box for the past, searching Forvo for it', async () => {
      await renderConnectedEditor();
      await fillLalechet();
      expect(
        within(box('Past audio')).getByRole('link', { name: /Forvo/ }).getAttribute('href'),
      ).toBe(`https://forvo.com/word/${encodeURIComponent('הלך')}/#he`);
    });

    test('takes a drop on the name of a box into that box', async () => {
      await renderConnectedEditor();
      await fillLalechet();
      await dropFiles([OTHER], screen.getByText('Past audio'));
      expect(attachedIn('Past audio')).toBe(OTHER.name);
      expect(attachedIn('Infinitive audio')).toBeUndefined();
    });

    test('lights up only the box that a dragged recording would land in', async () => {
      await renderConnectedEditor();
      await fillLalechet();
      const dataTransfer = {
        ...emptyTransfer,
        types: ['Files'],
        items: [{ kind: 'file', type: 'audio/mpeg' }],
      };
      function litUp() {
        return ['Images', 'Infinitive audio', 'Past audio'].filter((name) =>
          screen.getByRole('group', { name }).querySelector('.border-sky-400'),
        );
      }
      await fireEvent.dragOver(box('Past audio'), { dataTransfer });
      expect(litUp()).toEqual(['Past audio']);
      // Either box could be meant until the drop gives the recording's name.
      await fireEvent.dragOver(document.body, { dataTransfer });
      expect(litUp()).toEqual([]);

      await dropFiles([LALECHET], box('Infinitive audio'));
      await fireEvent.dragOver(document.body, { dataTransfer });
      expect(litUp()).toEqual(['Past audio']);
      await fireEvent(document.body, new MouseEvent('dragleave', { bubbles: true }));
      expect(litUp()).toEqual([]);
    });

    test('sends two Forvo downloads dropped together each to its own box', async () => {
      await renderConnectedEditor();
      await fillLalechet();
      await dropFiles([HALACH, LALECHET]);
      expect(attachedIn('Infinitive audio')).toBe(LALECHET.name);
      expect(attachedIn('Past audio')).toBe(HALACH.name);
    });

    test('sends a Forvo download to the form it names, over the one box still empty', async () => {
      await renderConnectedEditor();
      await fillLalechet();
      await dropFiles([LALECHET]);
      const again = new File(['again'], 'pronunciation_he_ללכת (1).mp3', { type: 'audio/mpeg' });
      await dropFiles([again]);
      expect(attachedIn('Infinitive audio')).toBe(again.name);
      expect(attachedIn('Past audio')).toBeUndefined();
    });

    test('takes any other drop elsewhere into the one box still empty', async () => {
      await renderConnectedEditor();
      await fillLalechet();
      await dropFiles([LALECHET], box('Infinitive audio'));
      await dropFiles([OTHER]);
      expect(attachedIn('Past audio')).toBe(OTHER.name);
    });

    test.each([
      [
        'both boxes are empty',
        [],
        'Drop the recording on “Infinitive audio” or “Past audio”, for the form it says.',
      ],
      [
        'both boxes are full',
        [LALECHET, HALACH],
        'Both recordings are attached. Drop the new recording on the one it replaces.',
      ],
    ])('refuses a drop elsewhere when %s', async (_, held, refusal) => {
      await renderConnectedEditor();
      await fillLalechet();
      const [word, past] = held;
      if (word && past) {
        await dropFiles([word], box('Infinitive audio'));
        await dropFiles([past], box('Past audio'));
      }
      await dropFiles([OTHER]);
      expect(screen.getByRole('alert').textContent).toBe(refusal);
      expect(attachedIn('Infinitive audio')).toBe(word?.name);
      expect(attachedIn('Past audio')).toBe(past?.name);
    });
  });

  describe('for a verb without an infinitive', () => {
    test('offers no box for the past', async () => {
      await renderConnectedEditor();
      await fillInputs({ word: 'דובר', pointed: 'דֻּבַּר', gloss: 'to be spoken' });
      await fillVerb("pu'al", '');
      expect(screen.queryByRole('group', { name: 'Past audio' })).toBeNull();
    });
  });
});
