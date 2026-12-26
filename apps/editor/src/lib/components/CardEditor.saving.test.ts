// @vitest-environment jsdom

import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { APP_BUG_MESSAGE } from '#lib/api/http.ts';
import { HELP_PAGE_URL } from '#lib/site.ts';
import { kelevNote, loadedNote } from '#tests/real-notes.ts';
import {
  addButton,
  claudeAnswered,
  fillDag,
  input,
  pressCmdEnter,
  renderConnectedEditor,
  renderEditor,
  skipImage,
  typeExample,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { addRequests, ankiWithoutDeck, saveRequests, stubAddon } from './testing/stub-addon.ts';

const kelev = kelevNote();

function saveButton() {
  return screen.getByRole('button', { name: 'Check and save' }) as HTMLButtonElement;
}

async function changeMeaning(meaning: string) {
  await typeInto(input('English meaning'), meaning);
}

describe('CardEditor', () => {
  describe('adding to the deck', () => {
    const dagFields = {
      ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
      Word: 'דג',
      'Word pointed': 'דָּג',
      Meanings: 'fish',
      Answer: 'דג',
      'Answer pointed': 'דָּג',
      'Part of speech': 'other',
    };

    async function add() {
      await fireEvent.click(addButton());
      await claudeAnswered();
      await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
    }

    test('sends every field, refusing a duplicate', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await skipImage();
      await add();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toEqual([
        {
          method: 'POST',
          path: '/api/anki/notes',
          body: { fields: dagFields, allowDuplicate: false },
        },
      ]);
    });

    test('writes each example on its own line, its Hebrew in a <bdi> with the word bold, and its English in a <span>', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await skipImage();
      await typeExample(1, { hebrew: 'איפה הדג?', english: 'Where is the fish?' });
      await fireEvent.click(screen.getByRole('button', { name: '+ Another example' }));
      await typeExample(2, { hebrew: 'דג & צ׳יפס.', english: '' });
      await add();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)[0]?.body).toEqual({
        fields: {
          ...dagFields,
          Examples:
            '<bdi lang="he">איפה <b>הדג</b>?</bdi><span class="sep"> — </span>' +
            '<span lang="en">Where is the fish?</span><br>' +
            '<bdi lang="he"><b>דג</b> &amp; צ׳יפס.</bdi>',
        },
        allowDuplicate: false,
      });
    });

    test('shows a field as the card shows it, not its HTML', async () => {
      await renderConnectedEditor({ notes: [kelev] }, kelev);
      const images = screen.getByRole('group', { name: 'Images' });
      await fireEvent.click(within(images).getByRole('button', { name: 'Remove image 1' }));
      await skipImage();

      await fireEvent.click(saveButton());
      const changed = [...document.querySelectorAll('dt')].map((term) => term.parentElement);
      expect(changed.map((change) => change?.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
        'Images Removed: Image: dog-on-a-beach.jpg',
      ]);
    });

    test('takes Cmd+Enter twice', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await skipImage();
      await pressCmdEnter();
      expect(addRequests(requests)).toEqual([]);
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
    });

    describe('after adding', () => {
      test('saves a change to the added note, rather than adding another', async () => {
        const requests = await renderConnectedEditor();
        await fillDag();
        await skipImage();
        await add();
        await screen.findByText('Added to the deck.');
        expect(screen.queryByRole('button', { name: 'Check and add' })).toBeNull();

        await typeInto(input('English meaning'), 'carp');
        await fireEvent.click(saveButton());
        await claudeAnswered();
        await fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
        await screen.findByText('Saved to Anki.');
        expect(addRequests(requests)).toHaveLength(1);
        expect(saveRequests(requests)).toEqual([
          {
            method: 'POST',
            path: '/api/anki/notes/1',
            body: { fields: { Meanings: 'carp' }, mod: 1 },
          },
        ]);
      });
    });

    describe('when Anki holds a note with the same Hebrew', () => {
      async function addDuplicate() {
        let refused = false;
        const requests = await renderConnectedEditor({
          addNote: ({ fields, allowDuplicate }) => {
            if (allowDuplicate) return Response.json({ noteId: 1, mod: 1, fields });
            refused = true;
            return Response.json(
              { message: 'Your deck already has a word with this Hebrew.' },
              { status: 409 },
            );
          },
        });
        await fillDag();
        await skipImage();
        await add();
        await screen.findByRole('button', { name: 'Add anyway' });
        expect(refused).toBe(true);
        return requests;
      }

      test('says so, and adds only on Add anyway', async () => {
        const requests = await addDuplicate();
        expect(screen.getByRole('alert').textContent).toContain(
          'Your deck already has a word with this Hebrew.',
        );
        expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Add anyway' }));

        await fireEvent.click(screen.getByRole('button', { name: 'Add anyway' }));
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests).map(({ body }) => body)).toEqual([
          { fields: dagFields, allowDuplicate: false },
          { fields: dagFields, allowDuplicate: true },
        ]);
      });
    });

    describe('when Anki fails', () => {
      test('says so with the details, and stays a new note', async () => {
        await renderConnectedEditor({
          addNote: () => Response.json({ details: 'collection is not available' }, { status: 502 }),
        });
        await fillDag();
        await skipImage();
        await add();
        expect((await screen.findByRole('alert')).textContent).toBe(
          `Anki couldn't add this word. ${APP_BUG_MESSAGE}`,
        );
        expect(screen.getByRole('button', { name: 'Copy details' })).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Get help' }).getAttribute('href')).toBe(
          HELP_PAGE_URL,
        );
        expect(addButton().disabled).toBe(false);
      });
    });

    describe('on an empty card', () => {
      test('is disabled and asks for the starred fields', async () => {
        await renderConnectedEditor();
        expect(addButton().disabled).toBe(true);
        expect(screen.getByText('Fill in the starred fields.')).toBeTruthy();
      });
    });

    describe('while an input is blank', () => {
      test('is disabled and says what is still needed', async () => {
        await renderConnectedEditor();
        await typeInto(input('Hebrew word, without niqqud'), 'דג');
        expect(addButton().disabled).toBe(true);
        expect(
          screen.getByText(
            wholeText(
              'Still needed: English meaning, part of speech, Hebrew word with niqqud, image',
            ),
          ),
        ).toBeTruthy();
      });
    });

    describe('while Anki has a problem', () => {
      test('is disabled and says why', async () => {
        const requests = stubAddon({ ankiForSetup: ankiWithoutDeck });
        renderEditor();
        await screen.findByText(/^Anki has no deck named/);
        await fillDag();
        await skipImage();

        expect(addButton().disabled).toBe(true);
        expect(
          screen.getByText(
            "Anki can't take this word until you fix the problem at the top of the page.",
          ),
        ).toBeTruthy();
        await pressCmdEnter();
        expect(addRequests(requests)).toEqual([]);
      });
    });
  });

  describe('saving a loaded note', () => {
    test('shows what will change, then writes only that', async () => {
      const requests = await renderConnectedEditor({ notes: [kelev] }, kelev);
      await changeMeaning('hound');

      await fireEvent.click(saveButton());
      const changed = [...document.querySelectorAll('dt')].map((term) => term.parentElement);
      expect(changed.map((change) => change?.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
        'Meanings Before: dog After: hound',
      ]);
      expect(saveRequests(requests)).toEqual([]);

      await claudeAnswered();
      await fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)).toEqual([
        {
          method: 'POST',
          path: `/api/anki/notes/${kelev.noteId}`,
          body: { fields: { Meanings: 'hound' }, mod: kelev.mod },
        },
      ]);
    });

    test('takes Cmd+Enter twice', async () => {
      const requests = await renderConnectedEditor({ notes: [kelev] }, kelev);
      await changeMeaning('hound');
      await pressCmdEnter();
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy();
      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)).toHaveLength(1);
    });

    test('builds the next save on the note as the last one left it', async () => {
      const requests = await renderConnectedEditor({ notes: [kelev] }, kelev);
      await changeMeaning('hound');
      await pressCmdEnter();
      await claudeAnswered();
      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveButton().disabled).toBe(true);

      await changeMeaning('mutt');
      await pressCmdEnter();
      await claudeAnswered();
      await pressCmdEnter();
      await vi.waitFor(() => expect(saveRequests(requests)).toHaveLength(2));
      expect(saveRequests(requests)[1]?.body).toEqual({
        fields: { Meanings: 'mutt' },
        mod: kelev.mod + 1,
      });
    });

    describe('when nothing reads differently', () => {
      test('is disabled, and says so', async () => {
        await renderConnectedEditor({ notes: [kelev] }, kelev);
        expect(saveButton().disabled).toBe(true);
        expect(screen.getByText('No changes to save.')).toBeTruthy();
      });
    });

    describe('when an input is still blank', () => {
      test('is disabled, and names the input', async () => {
        await renderConnectedEditor({ notes: [kelev] }, loadedNote('כלב'));
        expect(saveButton().disabled).toBe(true);
        expect(screen.getByText(wholeText('Still needed: part of speech'))).toBeTruthy();
      });
    });

    describe('when the note changed in Anki since it loaded', () => {
      test('offers to load it again', async () => {
        const inAnki = { ...kelev, mod: kelev.mod + 1 };
        stubAddon({
          notes: [inAnki],
          saveNote: () =>
            Response.json(
              { message: 'This word changed in Anki since you opened it here.' },
              { status: 409 },
            ),
        });
        const onopennote = vi.fn();
        renderEditor({ note: kelev, onopennote });
        await changeMeaning('hound');
        await pressCmdEnter();
        await claudeAnswered();
        await pressCmdEnter();

        const bar = screen.getByRole('region', { name: 'Save' });
        expect((await within(bar).findByRole('alert')).textContent).toContain(
          'This word changed in Anki since you opened it here.',
        );
        await fireEvent.click(within(bar).getByRole('button', { name: 'Load again' }));
        await vi.waitFor(() => expect(onopennote).toHaveBeenCalledWith(inAnki));
      });
    });

    describe('when Anki refuses the write', () => {
      test('says so with the details', async () => {
        await renderConnectedEditor(
          {
            notes: [kelev],
            saveNote: () => Response.json({ details: 'OSError: disk full' }, { status: 500 }),
          },
          kelev,
        );
        await changeMeaning('hound');
        await pressCmdEnter();
        await claudeAnswered();
        await pressCmdEnter();
        expect((await screen.findByRole('alert')).textContent).toBe(
          `Anki couldn't save your changes. ${APP_BUG_MESSAGE}`,
        );
        expect(screen.getByRole('button', { name: 'Copy details' })).toBeTruthy();
      });
    });
  });
});
