// @vitest-environment jsdom
import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { fireEvent, screen, within } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addToDeck,
  audioWidget,
  choosePreposition,
  dropFiles,
  fillDag,
  fillInputs,
  fillVerb,
  input,
  renderConnectedEditor,
  renderEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { mediaRequests, spellingsRead } from './testing/requests-made.ts';
import { type AddonReplies, stubAddon } from './testing/stub-addon.ts';

const DAG = 'pronunciation_he_דג.mp3';
const DAG_AGAIN = 'pronunciation_he_דג (1).mp3';

const SEFER = 'pronunciation_he_ספר.mp3';
const ATTACH_IF_SEFER = wholeText('Attach a recording only if it says סֵפֶר, not סַפָּר or סָפַר.');
const CHECK_FOR_SEFER = wholeText('Make sure your recording says סֵפֶר, not סַפָּר or סָפַר.');

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
});

async function attachedName(name?: 'Infinitive audio') {
  return (await audioWidget(name).findByLabelText('Recording')).nextElementSibling?.textContent;
}

describe('CardEditor', () => {
  describe('finding a Forvo download', () => {
    describe('when one matches the word', () => {
      test('attaches it, and adds it under its own name', async () => {
        const requests = await renderConnectedEditor({
          forvoFilenames: () => [DAG],
        });
        await fillDag();
        expect(await attachedName()).toBe(DAG);
        expect(audioWidget().getByText('from Downloads')).toBeTruthy();

        expect(await addToDeck(requests)).toMatchObject({ fields: { Audio: `[sound:${DAG}]` } });
        expect(mediaRequests(requests)).toEqual([
          {
            method: 'POST',
            path: '/api/anki/media',
            body: { filename: DAG, data: btoa('mp3 bytes') },
          },
        ]);
      });

      test("drops the browser's suffix from the name", async () => {
        await renderConnectedEditor({ forvoFilenames: () => [DAG_AGAIN] });
        await fillDag();
        expect(await attachedName()).toBe(DAG);
      });
    });

    describe('when several match', () => {
      test('offers each, and attaches the one picked', async () => {
        await renderConnectedEditor({ forvoFilenames: () => [DAG_AGAIN, DAG] });
        await fillDag();
        await fireEvent.click(
          await audioWidget().findByRole('button', { name: `Attach ${DAG_AGAIN}` }),
        );
        expect(await attachedName()).toBe(DAG);
        expect(audioWidget().queryByRole('list', { name: 'Found in Downloads' })).toBeNull();
      });
    });

    describe('when the learner comes back to several choices', () => {
      test('leaves each player as it was, so one that is playing keeps playing', async () => {
        const requests = await renderConnectedEditor({
          forvoFilenames: () => [DAG_AGAIN, DAG],
        });
        function countTo(route: string) {
          return requests.filter(({ path }) => path.split('?')[0] === route).length;
        }
        await fillDag();
        const list = await audioWidget().findByRole('list', { name: 'Found in Downloads' });
        const players = [...list.querySelectorAll('audio')];
        await vi.waitFor(() =>
          expect(players.map((player) => player.getAttribute('src'))).toEqual([
            'blob:recording',
            'blob:recording',
          ]),
        );
        const looksBefore = countTo('/api/forvo/downloads');

        await fireEvent.focus(window);
        await vi.waitFor(() =>
          expect(countTo('/api/forvo/downloads')).toBeGreaterThan(looksBefore),
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(countTo('/api/forvo/downloads/file')).toBe(2);
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      });

      test('asks for the readings only once', async () => {
        await renderConnectedEditor({ forvoFilenames: () => [DAG_AGAIN, DAG] });
        await fillDag();
        await audioWidget().findByRole('list', { name: 'Found in Downloads' });
        await fireEvent.focus(window);
        await outlastTypingPause();
        expect(spellingsRead()).toEqual(['דג']);
      });
    });

    describe('when the word has several readings', () => {
      // Three of the fixture dictionary's readings of ספר: “book”, “barber” and “to count”.
      const oneForSefer: AddonReplies = {
        forvoFilenames: () => [SEFER],
        readings: () => ['סֵפֶר', 'סַפָּר', 'סָפַר'],
      };

      test('offers a lone download, and says which reading to listen for', async () => {
        await renderConnectedEditor(oneForSefer);
        await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });

        expect(await audioWidget().findByText(ATTACH_IF_SEFER)).toBeTruthy();
        expect(audioWidget().getByRole('button', { name: `Attach ${SEFER}` })).toBeTruthy();
        expect(audioWidget().queryByText(/Without a recording/)).toBeNull();
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });

      test('lists every reading before the niqqud is typed', async () => {
        await renderConnectedEditor(oneForSefer);
        await typeInto(input('Hebrew word, without niqqud'), 'ספר');

        expect(
          await audioWidget().findByText(
            wholeText(
              'A recording could say סֵפֶר, סַפָּר, or סָפַר. Attach one only if it says the word you mean.',
            ),
          ),
        ).toBeTruthy();
        expect(audioWidget().queryByText(/Listening card/)).toBeNull();
      });

      test('says nothing more once the learner attaches it', async () => {
        await renderConnectedEditor(oneForSefer);
        await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });
        await fireEvent.click(
          await audioWidget().findByRole('button', { name: `Attach ${SEFER}` }),
        );

        expect(await attachedName()).toBe(SEFER);
        expect(audioWidget().queryByText(CHECK_FOR_SEFER)).toBeNull();
      });

      test('says which reading to check for if the niqqud is typed after attaching', async () => {
        await renderConnectedEditor(oneForSefer);
        await typeInto(input('Hebrew word, without niqqud'), 'ספר');
        await fireEvent.click(
          await audioWidget().findByRole('button', { name: `Attach ${SEFER}` }),
        );
        await attachedName();
        await typeInto(input('Hebrew word, with niqqud'), 'סֵפֶר');
        expect(audioWidget().getByText(CHECK_FOR_SEFER)).toBeTruthy();
      });

      test('says it for a recording attached before the word was typed', async () => {
        await renderConnectedEditor(oneForSefer);
        await dropFiles([new File(['mp3'], 'mine.mp3', { type: 'audio/mpeg' })]);
        await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });

        expect(await audioWidget().findByText(CHECK_FOR_SEFER)).toBeTruthy();
        expect(await attachedName()).toBe('mine.mp3');
      });

      test('says nothing without a recording to check', async () => {
        await renderConnectedEditor({ ...oneForSefer, forvoFilenames: () => [] });
        await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });
        await vi.waitFor(() => expect(spellingsRead()).toEqual(['ספר']));
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(audioWidget().queryByText(/סַפָּר/)).toBeNull();
      });
    });

    describe("for a verb's infinitive and past", () => {
      test('attaches each to its own box, and adds them in order', async () => {
        const lalechet = 'pronunciation_he_ללכת.mp3';
        const halach = 'pronunciation_he_הלך.mp3';
        const requests = await renderConnectedEditor({
          forvoFilenames: () => [halach, lalechet],
        });
        await fillInputs({ word: 'ללכת', pointed: 'לָלֶכֶת', gloss: 'to go' });
        await fillVerb("pa'al", '', 'הלך');
        await choosePreposition('to go', 'None');
        expect(await attachedName('Infinitive audio')).toBe(lalechet);
        const pastBox = within(screen.getByRole('group', { name: 'Past audio' }));
        expect((await pastBox.findByLabelText('Recording')).nextElementSibling?.textContent).toBe(
          halach,
        );

        expect(await addToDeck(requests)).toMatchObject({
          fields: { Audio: `[sound:${lalechet}][sound:${halach}]` },
        });
      });
    });

    describe('when the download arrives after the word', () => {
      test('finds it once the tab regains focus', async () => {
        let downloaded: string[] = [];
        await renderConnectedEditor({ forvoFilenames: () => downloaded });
        await fillDag();
        await outlastTypingPause();
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();

        downloaded = [DAG];
        await fireEvent.focus(window);
        expect(await attachedName()).toBe(DAG);
      });
    });

    describe('when the word changes', () => {
      test('drops the audio found for the old word', async () => {
        await renderConnectedEditor({ forvoFilenames: () => [DAG] });
        await fillDag();
        expect(await attachedName()).toBe(DAG);

        await typeInto(input('Hebrew word, without niqqud'), 'דגל');
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });

      test('keeps audio the human attached', async () => {
        await renderConnectedEditor();
        await fillDag();
        const mp3 = new File(['mp3'], 'mine.mp3', { type: 'audio/mpeg' });
        await dropFiles([mp3]);
        await typeInto(input('Hebrew word, without niqqud'), 'דגל');
        expect(await attachedName()).toBe('mine.mp3');
      });
    });

    describe('when the human removes the found audio', () => {
      test('offers it instead of attaching it again', async () => {
        await renderConnectedEditor({ forvoFilenames: () => [DAG] });
        await fillDag();
        await attachedName();
        await fireEvent.click(audioWidget().getByRole('button', { name: 'Remove audio' }));

        expect(await audioWidget().findByRole('button', { name: `Attach ${DAG}` })).toBeTruthy();
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });
    });

    describe('when a closed window left a found recording', () => {
      function restoreDag() {
        stubAddon({ forvoFilenames: () => [DAG] });
        const draft = emptyCardDraft();
        draft.inputs.word = 'דג';
        draft.media.audio.word = {
          kind: 'new',
          filename: DAG,
          blob: new Blob(['mp3 bytes'], { type: 'audio/mpeg' }),
          foundFor: 'דג',
        };
        renderEditor({ restoredWord: { draft, picked: undefined } });
      }

      test('keeps it for its own word', async () => {
        restoreDag();
        await outlastTypingPause();
        expect(await attachedName()).toBe(DAG);
        expect(audioWidget().getByText('from Downloads')).toBeTruthy();
      });

      test('drops it for another word', async () => {
        restoreDag();
        await typeInto(input('Hebrew word, without niqqud'), 'דגל');
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });

      test('offers it once removed, instead of attaching it again', async () => {
        restoreDag();
        await fireEvent.click(audioWidget().getByRole('button', { name: 'Remove audio' }));

        expect(await audioWidget().findByRole('button', { name: `Attach ${DAG}` })).toBeTruthy();
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });
    });

    describe('when the learner attaches a recording while the found one is read', () => {
      test.each([
        ['is read', new Response('mp3 bytes')],
        ['fails', Response.json({ details: 'Oops' }, { status: 500 })],
      ])("keeps the learner's once the found one %s", async (_, response) => {
        const forvoFile = Promise.withResolvers<Response>();
        const requests = await renderConnectedEditor({
          forvoFilenames: () => [DAG],
          forvoFile: () => forvoFile.promise,
        });
        await fillDag();
        await vi.waitFor(() =>
          expect(requests.map(({ path }) => path)).toContainEqual(
            expect.stringContaining('/api/forvo/downloads/file'),
          ),
        );

        await dropFiles([new File(['mp3'], 'mine.mp3', { type: 'audio/mpeg' })]);
        forvoFile.resolve(response);
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(await attachedName()).toBe('mine.mp3');
        expect(audioWidget().queryByRole('alert')).toBeNull();
      });
    });

    describe('when Downloads is unreadable', () => {
      test('says why', async () => {
        await renderConnectedEditor({
          forvoFilenames: () => ({ unreadable: 'No access.' }),
        });
        await fillDag();
        expect(await audioWidget().findByText('No access.')).toBeTruthy();
      });
    });

    describe('when the found recording is gone by the time it is read', () => {
      test('says so', async () => {
        const message = 'Download the recording again.';
        await renderConnectedEditor({
          forvoFilenames: () => [DAG],
          forvoFile: () => Response.json({ message }, { status: 404 }),
        });
        await fillDag();
        expect((await audioWidget().findByRole('alert')).textContent?.trim()).toBe(
          `The card helper couldn't get a recording from your Downloads folder. ${message}`,
        );
      });
    });
  });
});
