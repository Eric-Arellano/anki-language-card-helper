// @vitest-environment jsdom

import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { fireEvent, screen, within } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { MISSING_NOTE_MESSAGE } from '#lib/anki/notes.ts';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { HELP_PAGE_URL } from '#lib/site.ts';
import { kelevNote, loadedNote } from '#tests/real-notes.ts';
import { stubImageDecoding } from '#tests/stub-image-decoding.ts';
import {
  addButton,
  addComment,
  claudeAnswered,
  dropFiles,
  fillDag,
  input,
  noteField,
  png,
  pressCmdEnter,
  renderConnectedEditor,
  renderEditor,
  typeExample,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { addRequests, mediaRequests, saveRequests } from './testing/requests-made.ts';
import {
  type AddonReplies,
  type AddonRequest,
  deckWasRenamed,
  heldReply,
  stubAddon,
} from './testing/stub-addon.ts';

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
      await add();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toEqual([
        {
          method: 'POST',
          path: '/api/anki/notes',
          body: { fields: dagFields, allowDuplicate: false, cardTypesToSuspend: [] },
        },
      ]);
    });

    test('writes each example on its own line, its Hebrew in a <bdi> with the word bold, and its English in a <span>', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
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
        cardTypesToSuspend: [],
      });
    });

    test('shows a field as the card shows it, not its HTML', async () => {
      await renderConnectedEditor({ notes: [kelev] }, kelev);
      const images = screen.getByRole('group', { name: 'Images' });
      await fireEvent.click(within(images).getByRole('button', { name: 'Remove image 1' }));

      await fireEvent.click(saveButton());
      const changed = [...document.querySelectorAll('dt')].map((term) => term.parentElement);
      expect(changed.map((change) => change?.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
        'Images Removed: Image: dog-on-a-beach.jpg',
      ]);
    });

    test('takes Cmd+Enter twice', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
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
            body: { fields: { Meanings: 'carp' }, mod: 1, cardTypesToSuspend: [] },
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
          { fields: dagFields, allowDuplicate: false, cardTypesToSuspend: [] },
          { fields: dagFields, allowDuplicate: true, cardTypesToSuspend: [] },
        ]);
      });
    });

    describe('when Anki fails', () => {
      test('says so with the details, and stays a new note', async () => {
        await renderConnectedEditor({
          addNote: () => Response.json({ details: 'collection is not available' }, { status: 502 }),
        });
        await fillDag();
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
          screen.getByText(wholeText('Still needed: English meaning, part of speech')),
        ).toBeTruthy();
      });
    });

    describe('while Anki has a problem', () => {
      test('is disabled and says why', async () => {
        const requests = stubAddon({ setup: () => deckWasRenamed });
        renderEditor();
        await screen.findByText(/^Anki has no deck named/);
        await fillDag();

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
          body: { fields: { Meanings: 'hound' }, mod: kelev.mod, cardTypesToSuspend: [] },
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
        cardTypesToSuspend: [],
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
      const inAnki = { ...kelev, mod: kelev.mod + 1 };

      async function saveStale() {
        stubAddon({
          notes: [inAnki],
          saveNote: () =>
            Response.json(
              { message: 'This word changed in Anki since you opened it here.' },
              { status: 409 },
            ),
        });
        const onopennote = vi.fn();
        renderEditor({ openedNote: kelev, onopennote });
        await changeMeaning('hound');
        await pressCmdEnter();
        await claudeAnswered();
        await pressCmdEnter();
        const bar = within(screen.getByRole('region', { name: 'Save' }));
        await bar.findByRole('button', { name: 'Load again' });
        return { bar, onopennote };
      }

      test('offers to load it again', async () => {
        const { bar, onopennote } = await saveStale();
        expect(bar.getByRole('alert').textContent).toContain(
          'This word changed in Anki since you opened it here.',
        );
        await fireEvent.click(bar.getByRole('button', { name: 'Load again' }));
        await vi.waitFor(() => expect(onopennote).toHaveBeenCalledWith(inAnki));
      });

      test('says so when loading it again fails, and keeps the edit', async () => {
        const { bar, onopennote } = await saveStale();
        // The learner deletes the word in Anki.
        stubAddon();
        await fireEvent.click(bar.getByRole('button', { name: 'Load again' }));
        await vi.waitFor(() =>
          expect(bar.getByRole('alert').textContent).toBe(
            `The card helper couldn't load this word again. ${MISSING_NOTE_MESSAGE}`,
          ),
        );
        expect(onopennote).not.toHaveBeenCalled();
        expect(input('English meaning').value).toBe('hound');
      });
    });

    describe('when Anki refuses the write', () => {
      test('says so with the details', async () => {
        await renderConnectedEditor(
          {
            notes: [kelev],
            saveNote: () => Response.json({ details: 'OSError at writes.py:97' }, { status: 500 }),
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

  describe.each([
    {
      saving: 'an add',
      confirmLabel: 'Add to deck',
      done: 'Added to the deck.',
      written: { noteId: 1, mod: 1, fields: {} },
      open: async (replies: AddonReplies) => {
        const requests = await renderConnectedEditor(replies);
        await fillDag();
        return requests;
      },
      writes: addRequests,
    },
    {
      saving: 'a save',
      confirmLabel: 'Save changes',
      done: 'Saved to Anki.',
      written: { ...kelev, mod: kelev.mod + 1 },
      open: async (replies: AddonReplies) => {
        const requests = await renderConnectedEditor({ ...replies, notes: [kelev] }, kelev);
        await changeMeaning('hound');
        return requests;
      },
      writes: saveRequests,
    },
  ])('an edit made during $saving', ({ confirmLabel, done, written, open, writes }) => {
    beforeEach(() => {
      stubImageDecoding();
      URL.createObjectURL = vi.fn(() => 'blob:preview');
      URL.revokeObjectURL = vi.fn();
    });

    async function confirm(label: string) {
      await pressCmdEnter();
      await claudeAnswered();
      await fireEvent.click(screen.getByRole('button', { name: label }));
    }

    async function attachImage() {
      const shown = screen.queryAllByRole('img').length;
      await dropFiles([png]);
      await vi.waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(shown + 1));
    }

    function fieldsSent(request: AddonRequest | undefined) {
      return (request?.body as { fields: Record<string, string> } | undefined)?.fields ?? {};
    }

    function fileSent(requests: AddonRequest[]) {
      return (mediaRequests(requests)[0]?.body as { filename: string } | undefined)?.filename;
    }

    test('while a file is stored is left out, and stays a change', async () => {
      const { reply, send } = heldReply<Response>();
      const requests = await open({ storeMedia: (body) => reply(body) });
      await attachImage();
      await confirm(confirmLabel);
      await vi.waitFor(() => expect(mediaRequests(requests)).toHaveLength(1));

      await addComment();
      await typeInto(noteField('Comments'), 'freshwater');
      // Under the name asked for, since another would itself be a change to save.
      send(Response.json({ filename: fileSent(requests) }));
      await screen.findByText(done);
      expect(fieldsSent(writes(requests)[0]).Comments ?? '').toBe('');
      expect(noteField('Comments').value).toBe('freshwater');
      expect(saveButton().disabled).toBe(false);
    });

    describe('while the note is written', () => {
      async function editWhileWriting(edit: () => Promise<void>) {
        const { reply, send } = heldReply<Response>();
        // Only the first write waits, so the next save goes through.
        let writing = 0;
        const requests = await open({
          addNote: (body) => {
            writing += 1;
            return reply(body);
          },
          saveNote: (note, body) => {
            writing += 1;
            if (writing === 1) return reply(body);
            return Response.json({ ...note, fields: { ...note.fields, ...body.fields } });
          },
        });
        await confirm(confirmLabel);
        await vi.waitFor(() => expect(writes(requests)).toHaveLength(1));
        await edit();
        const fields = fieldsSent(writes(requests)[0]);
        send(Response.json({ ...written, fields: { ...written.fields, ...fields } }));
        await screen.findByText(done);
        return requests;
      }

      test('stays a change, which the next save writes alone', async () => {
        const requests = await editWhileWriting(async () => {
          await addComment();
          await typeInto(noteField('Comments'), 'freshwater');
        });
        await confirm('Save changes');
        await screen.findByText('Saved to Anki.');
        expect(saveRequests(requests).at(-1)?.body).toEqual({
          fields: { Comments: 'freshwater' },
          mod: written.mod,
          cardTypesToSuspend: [],
        });
      });

      test('keeps the cursor in its field', async () => {
        await editWhileWriting(async () => {
          await addComment();
          await typeInto(noteField('Comments'), 'freshwater');
        });
        expect(document.activeElement).toBe(noteField('Comments'));
      });

      test('stores an image it attached with the next save', async () => {
        const requests = await editWhileWriting(attachImage);
        expect(mediaRequests(requests)).toEqual([]);
        await confirm('Save changes');
        await vi.waitFor(() => expect(mediaRequests(requests)).toHaveLength(1));
        await screen.findByText('Saved to Anki.');
        const fields = fieldsSent(saveRequests(requests).at(-1));
        expect(Object.keys(fields)).toEqual(['Images']);
        expect(fields.Images).toContain(fileSent(requests));
      });
    });
  });
});
