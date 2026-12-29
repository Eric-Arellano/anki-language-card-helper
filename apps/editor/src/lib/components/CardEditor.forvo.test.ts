// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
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
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { mediaRequests } from './testing/requests-made.ts';
import type { AddonReplies } from './testing/stub-addon.ts';

const DAG = 'pronunciation_he_דג.mp3';
const DAG_AGAIN = 'pronunciation_he_דג (1).mp3';
const DAG_THIRD = 'pronunciation_he_דג (2).mp3';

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
    });

    describe('when the learner comes back to several choices', () => {
      test('leaves each player as it was, so one that is playing keeps playing', async () => {
        let downloaded = [DAG_AGAIN, DAG];
        const requests = await renderConnectedEditor({ forvoFilenames: () => downloaded });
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

        downloaded = [DAG_THIRD, ...downloaded];
        await fireEvent.focus(window);
        await audioWidget().findByRole('button', { name: `Attach ${DAG_THIRD}` });
        // Only the new one's.
        await vi.waitFor(() => expect(countTo('/api/forvo/downloads/file')).toBe(3));
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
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
      });

      test('says it of an attached recording, until that is removed', async () => {
        await renderConnectedEditor({ ...oneForSefer, forvoFilenames: () => [] });
        await dropFiles([new File(['mp3'], 'mine.mp3', { type: 'audio/mpeg' })]);
        await typeInto(input('Hebrew word, without niqqud'), 'ספר');
        expect(
          await audioWidget().findByText(
            wholeText(
              'Your recording could say סֵפֶר, סַפָּר, or סָפַר. Make sure it says the word you mean.',
            ),
          ),
        ).toBeTruthy();

        await typeInto(input('Hebrew word, with niqqud'), 'סֵפֶר');
        expect(audioWidget().getByText(CHECK_FOR_SEFER)).toBeTruthy();

        await fireEvent.click(audioWidget().getByRole('button', { name: 'Remove audio' }));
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

    describe('when the human removes the found audio', () => {
      test('offers it instead, to attach again', async () => {
        await renderConnectedEditor({ forvoFilenames: () => [DAG_AGAIN] });
        await fillDag();
        await attachedName();
        await fireEvent.click(audioWidget().getByRole('button', { name: 'Remove audio' }));

        await fireEvent.click(
          await audioWidget().findByRole('button', { name: `Attach ${DAG_AGAIN}` }),
        );
        expect(await attachedName()).toBe(DAG);
        expect(audioWidget().queryByRole('list', { name: 'Found in Downloads' })).toBeNull();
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
