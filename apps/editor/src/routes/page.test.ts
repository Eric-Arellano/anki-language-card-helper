// @vitest-environment jsdom

import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { draftFromNote } from '@anki-hebrew/card/from-note.ts';
import { type ClaudeAccess, type ClaudeOff, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { MISSING_NOTE_MESSAGE } from '#lib/anki/notes.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import { keepWordInProgress, type WordInProgress } from '#lib/api/draft.ts';
import {
  addComment,
  addToDeck,
  choosePartOfSpeech,
  claudeAnswered,
  dropFiles,
  fillDag,
  input,
  noteField,
  pressCmdEnter,
  typeInto,
} from '#lib/components/testing/editor-page.ts';
import { addRequests } from '#lib/components/testing/requests-made.ts';
import { type AddonReplies, heldReply, stubAddon } from '#lib/components/testing/stub-addon.ts';
import { ADDING_WORDS_PAGE_URL } from '#lib/site.ts';
import { loadedNote } from '#tests/real-notes.ts';
import { stubImageDecoding } from '#tests/stub-image-decoding.ts';
import Page from './+page.svelte';

// Outside Anki it keeps nothing, and its own tests cover what it sends.
vi.mock('#lib/api/draft.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/api/draft.ts')>()),
  keepWordInProgress: vi.fn(() => () => {}),
}));

/** The word the page last had the add-on keep. */
function keptWord(): WordInProgress | undefined {
  return vi.mocked(keepWordInProgress).mock.lastCall?.[0];
}

async function renderPage(
  replies: AddonReplies = {},
  restoredWord?: WordInProgress,
  claude: ClaudeAccess = { kind: 'ready' },
) {
  const requests = stubAddon(replies);
  render(Page, {
    data: { claude, cardTypesOff: [], restoredWord },
    params: {},
  });
  return requests;
}

const kelev = loadedNote('כלב');

// The deck check finds כלב, and Anki holds it.
async function renderPageFindingKelev(replies: AddonReplies = {}) {
  const requests = await renderPage({
    ...replies,
    foundByWord: [noteInfo('כלב')],
    notes: [kelev],
  });
  await typeInto(input('Hebrew word, without niqqud'), 'כלב');
  return requests;
}

/** Starts a new word where something typed would be lost, which the page asks about first. */
async function replaceWithNewWord() {
  await fireEvent.click(screen.getByRole('button', { name: 'Start a new word' }));
  await fireEvent.click(screen.getByRole('button', { name: 'Replace and start' }));
}

async function clickFoundNote() {
  const check = screen.getByRole('region', { name: 'Already in the deck' });
  await fireEvent.click(await within(check).findByRole('button', { name: /כֶּלֶב/ }));
}

describe('the page', () => {
  describe('before anything is added', () => {
    test('offers no next word, and starts in the word input', async () => {
      await renderPage();
      expect(screen.queryByRole('button', { name: 'Next word' })).toBeNull();
      expect(document.activeElement).toBe(input('Hebrew word, without niqqud'));
    });

    test('links to the guide in another tab, so the word stays open', async () => {
      await renderPage();
      const guide = screen.getByRole('link', { name: 'Guide' });
      expect(guide.getAttribute('href')).toBe(ADDING_WORDS_PAGE_URL);
      expect(guide.getAttribute('target')).toBe('_blank');
    });
  });

  describe('after adding a note', () => {
    async function addNote() {
      const requests = await renderPage();
      await fillDag();
      await addComment();
      await typeInto(noteField('Comments'), 'freshwater');
      await addToDeck(requests);
    }

    test('keeps the note, in case it needs fixing and saving again', async () => {
      await addNote();
      expect(input('Hebrew word, without niqqud').value).toBe('דג');
      expect(noteField('Comments').value).toBe('freshwater');
    });

    test('focuses Next word, so Enter is all it takes', async () => {
      await addNote();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next word' }));
    });

    describe('on Next word', () => {
      test('starts over with every input blank and the word focused', async () => {
        await addNote();
        await fireEvent.click(screen.getByRole('button', { name: 'Next word' }));

        expect(input('Hebrew word, without niqqud').value).toBe('');
        expect(input('English meaning').value).toBe('');
        expect(screen.queryByLabelText('Comments', { selector: 'textarea' })).toBeNull();
        expect(screen.queryByText('Added to the deck.')).toBeNull();
        expect(screen.getByText('Fill in the starred fields.')).toBeTruthy();
        expect(document.activeElement).toBe(input('Hebrew word, without niqqud'));
      });

      test.each([
        [
          'a field',
          () => typeInto(noteField('Comments'), 'saltwater'),
          () => noteField('Comments'),
          'saltwater',
        ],
        [
          'the word alone',
          () => typeInto(input('Hebrew word, without niqqud'), 'דגים'),
          () => input('Hebrew word, without niqqud'),
          'דגים',
        ],
      ])(
        'asks first after an edit to %s, and keeps it when cancelled',
        async (_, edit, edited, value) => {
          await addNote();
          await edit();
          await fireEvent.click(screen.getByRole('button', { name: 'Next word' }));
          expect(screen.getByRole('alert').textContent).toBe(
            "Starting a new word would replace what you've typed here.",
          );

          await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
          expect(edited().value).toBe(value);

          await fireEvent.click(screen.getByRole('button', { name: 'Next word' }));
          await fireEvent.click(screen.getByRole('button', { name: 'Replace and start' }));
          expect(input('Hebrew word, without niqqud').value).toBe('');
        },
      );
    });
  });

  describe('on clicking a note in the deck check', () => {
    test('opens it in the editor', async () => {
      await renderPageFindingKelev();
      await clickFoundNote();
      expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
      expect(input('English meaning').value).toBe('dog');
      expect(input('Hebrew word, with niqqud').value).toBe('כֶּלֶב');
    });

    describe('after typing more than the word', () => {
      async function typeAndClick() {
        await renderPageFindingKelev();
        await typeInto(input('English meaning'), 'hound');
        await clickFoundNote();
      }

      test('asks before replacing the draft', async () => {
        await typeAndClick();
        expect(screen.getByRole('alert').textContent).toContain("would replace what you've typed");
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Replace and edit' }),
        );
        await fireEvent.click(screen.getByRole('button', { name: 'Replace and edit' }));
        expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
        expect(input('English meaning').value).toBe('dog');
      });

      test('keeps the draft when cancelled', async () => {
        await typeAndClick();
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(screen.queryByRole('heading', { name: /^Editing/ })).toBeNull();
        expect(input('English meaning').value).toBe('hound');
      });
    });

    describe('after adding a word while it asks about replacing it', () => {
      test('takes back the question, since Anki holds the word', async () => {
        const requests = await renderPageFindingKelev();
        await fillDag();
        await clickFoundNote();
        expect(screen.getByRole('button', { name: 'Replace and edit' })).toBeTruthy();
        await addToDeck(requests);
        expect(screen.queryByRole('button', { name: 'Replace and edit' })).toBeNull();
      });
    });

    describe('after a recording of the word attaches itself from Downloads', () => {
      test('opens it without asking', async () => {
        URL.createObjectURL = vi.fn(() => 'blob:recording');
        URL.revokeObjectURL = vi.fn();
        const download = 'pronunciation_he_כלב.mp3';
        await renderPageFindingKelev({
          forvoFilenames: () => [download],
        });
        await screen.findByText(download);
        await clickFoundNote();
        expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
      });
    });

    describe('after adding a word with an image', () => {
      test('opens it without asking, since Anki holds the image', async () => {
        stubImageDecoding();
        URL.createObjectURL = vi.fn(() => 'blob:image');
        URL.revokeObjectURL = vi.fn();
        const requests = await renderPageFindingKelev();
        await fillDag();
        await fireEvent.paste(window, {
          clipboardData: {
            items: [
              {
                kind: 'file',
                type: 'image/png',
                getAsFile: () => new File(['png'], 'dag.png', { type: 'image/png' }),
              },
            ],
          },
        });
        await screen.findByRole('img');
        await addToDeck(requests);

        await clickFoundNote();
        expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
      });
    });

    describe('when Anki no longer has the note', () => {
      test('says so, and keeps the draft', async () => {
        await renderPage({ foundByWord: [noteInfo('כלב')] });
        await typeInto(input('Hebrew word, without niqqud'), 'כלב');
        await clickFoundNote();
        expect((await screen.findByRole('alert')).textContent).toBe(MISSING_NOTE_MESSAGE);
        expect(screen.queryByRole('heading', { name: /^Editing/ })).toBeNull();
      });
    });
  });

  describe('once a reply turns Claude off', () => {
    async function addWithCheckFindingOff(access: ClaudeOff) {
      const requests = await renderPage({
        check: () => {
          throw new ClaudeOffError(access);
        },
      });
      await fillDag();
      await addToDeck(requests);
      return requests;
    }

    function claudeStatus(): string[] {
      return screen
        .getAllByText(/Claude is off/)
        .map((line) => line.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    }

    test('says so once, in the header, and still adds the note', async () => {
      const requests = await addWithCheckFindingOff({ kind: 'spendLimit', limit: 'own' });
      expect(claudeStatus()).toEqual([
        'Claude is off because the Anthropic account reached its spend limit. Adding and saving still work. Raise the limit, then click “Turn on Claude”.',
      ]);
      expect(screen.getByRole('link', { name: 'Raise the limit' }).getAttribute('href')).toBe(
        'https://platform.claude.com/settings/spend-limits',
      );
      expect(requests.filter(({ path }) => path === '/api/anki/notes')).toHaveLength(1);
    });

    test('says where to add credit once the balance is spent', async () => {
      await addWithCheckFindingOff({ kind: 'noCredit' });
      expect(claudeStatus()).toEqual([
        'Claude is off because the Anthropic account is out of credit. Adding and saving still work. Add credit, then click “Turn on Claude”.',
      ]);
      expect(screen.getByRole('link', { name: 'Add credit' }).getAttribute('href')).toBe(
        'https://platform.claude.com/settings/billing',
      );
    });

    test.each<[string, ClaudeOff, string]>([
      [
        'the cap of its tier, which only a new month lifts',
        { kind: 'spendLimit', limit: 'tier' },
        "Claude is off because the Anthropic account used up this month's allowance. Adding and saving still work, and Claude is back next month.",
      ],
      [
        'a refused key, which only a new key replaces',
        { kind: 'keyRefused' },
        'Claude is off because Anthropic refused your Claude key. Adding and saving still work. To use another key, open Settings.',
      ],
    ])('doesn’t offer to turn Claude on after %s', async (_, access, status) => {
      await addWithCheckFindingOff(access);
      expect(claudeStatus()).toEqual([status]);
      expect(screen.queryByRole('button', { name: 'Turn on Claude' })).toBeNull();
    });

    test('keeps Claude off for the next word', async () => {
      await addWithCheckFindingOff({ kind: 'spendLimit', limit: 'own' });
      await fireEvent.click(screen.getByRole('button', { name: 'Next word' }));

      expect(screen.getByText(/Claude is off/)).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Check and add' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
    });

    test('turns Claude on when asked, keeping the word', async () => {
      await addWithCheckFindingOff({ kind: 'noCredit' });
      await fireEvent.click(screen.getByRole('button', { name: 'Turn on Claude' }));

      expect(screen.queryByText(/Claude is off/)).toBeNull();
      expect(screen.getByRole('button', { name: /^Check and save/ })).toBeTruthy();
      expect(input('Hebrew word, without niqqud').value).toBe('דג');
    });
  });

  describe('while Settings is open', () => {
    function settingsButton() {
      const bar = screen.getByRole('navigation', { name: 'Card helper' });
      return within(bar).getByRole('button', { name: 'Settings' });
    }

    // Filled in, so that Cmd+Enter would review it.
    async function openSettingsOverDag() {
      stubImageDecoding();
      URL.createObjectURL = vi.fn(() => 'blob:image');
      URL.revokeObjectURL = vi.fn();
      const requests = await renderPage();
      await fillDag();
      settingsButton().focus();
      await fireEvent.click(settingsButton());
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Settings' }));
      return requests;
    }

    async function clickReplaceKey() {
      await fireEvent.click(screen.getByRole('button', { name: 'Replace key' }));
    }

    async function clickDone() {
      await fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    }

    test('hides the word, and Done brings it back as it was', async () => {
      await openSettingsOverDag();
      expect(settingsButton().getAttribute('aria-current')).toBe('page');
      expect(screen.queryByRole('region', { name: 'Save' })).toBeNull();

      await clickDone();
      expect(screen.queryByRole('heading', { name: 'Settings' })).toBeNull();
      expect(settingsButton().getAttribute('aria-current')).toBeNull();
      expect(input('Hebrew word, without niqqud').value).toBe('דג');
      expect(input('English meaning').value).toBe('fish');
      await waitFor(() => expect(document.activeElement).toBe(settingsButton()));
    });

    test('starts at the top, and Done scrolls back to where the word was', async () => {
      await renderPage();
      document.documentElement.scrollTop = 300;
      await fireEvent.click(settingsButton());
      await waitFor(() => expect(document.documentElement.scrollTop).toBe(0));

      await clickDone();
      await waitFor(() => expect(document.documentElement.scrollTop).toBe(300));
    });

    test('starts at Claude from the line about Claude, once what is above it shows', async () => {
      const scrolledTo: Element[] = [];
      Element.prototype.scrollIntoView = function () {
        scrolledTo.push(this);
      };
      await renderPage({}, undefined, { kind: 'noKey' });
      const header = screen.getByText(/Set up Claude in/);
      await fireEvent.click(within(header).getByRole('button', { name: 'Settings' }));

      await waitFor(() => expect(document.activeElement).toBe(input('Claude key')));
      expect(screen.getByRole('region', { name: 'Study time' })).toBeTruthy();
      expect(scrolledTo.map((element) => element.textContent)).toEqual([
        expect.stringContaining('Claude is optional.'),
      ]);
    });

    // `fireEvent` answers false once something prevents the browser's default.
    test.each([
      ['a file from replacing the page', ['Files'], 'heading', true],
      ['a file from replacing the page, even over the key', ['Files'], 'key', true],
      ['a link from replacing the page', ['text/uri-list'], 'heading', true],
      ['no text from landing in the key', ['text/plain'], 'key', false],
    ])('stops %s', async (_, types, over, stopped) => {
      await openSettingsOverDag();
      await clickReplaceKey();
      const target =
        over === 'key' ? input('New key') : screen.getByRole('heading', { name: 'Settings' });
      const dataTransfer = { types, files: [], items: [] };
      expect(await fireEvent.dragOver(target, { dataTransfer })).toBe(!stopped);
      expect(await fireEvent.drop(target, { dataTransfer })).toBe(!stopped);
    });

    const image = new File(['png'], 'dag.png', { type: 'image/png' });

    test.each<[string, () => Promise<unknown>, () => unknown]>([
      ['Cmd+Enter', pressCmdEnter, () => screen.queryByRole('button', { name: 'Add to deck' })],
      [
        'a pasted image',
        () =>
          fireEvent.paste(window, {
            clipboardData: {
              items: [{ kind: 'file', type: image.type, getAsFile: () => image }],
            },
          }),
        () => screen.queryByRole('img'),
      ],
      ['a dropped image', () => dropFiles([image]), () => screen.queryByRole('img')],
    ])('%s does nothing to the word', async (_, act, whatItWouldDo) => {
      await openSettingsOverDag();
      await act();
      await clickDone();
      await new Promise((resolve) => setTimeout(resolve));
      expect(whatItWouldDo()).toBeNull();

      // Or this would pass however the page treats it.
      await act();
      await waitFor(() => expect(whatItWouldDo()).not.toBeNull());
    });

    test('a card type turned off is left out of the word', async () => {
      const requests = await openSettingsOverDag();
      await fireEvent.click(screen.getByRole('checkbox', { name: /^Listening/ }));
      await clickDone();

      expect(await addToDeck(requests)).toMatchObject({ cardTypesToSuspend: ['Listening'] });
    });

    test('a removed key turns Claude off for the word, which never holds the key', async () => {
      await openSettingsOverDag();
      await clickReplaceKey();
      await typeInto(input('New key'), 'sk-ant-secret');
      await fireEvent.click(screen.getByRole('button', { name: 'Save key' }));
      await screen.findByText('✓ Your key worked, so Claude is on.');
      await fireEvent.click(screen.getByRole('button', { name: 'Remove key' }));
      await screen.findByRole('link', { name: 'See how to get a key' });
      await clickDone();

      expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
      expect(JSON.stringify(vi.mocked(keepWordInProgress).mock.calls)).not.toContain('sk-ant');
    });
  });

  describe('the word in progress', () => {
    test('is kept as it is typed, and dropped once it is added', async () => {
      const requests = await renderPage();
      expect(keptWord()).toBeUndefined();
      await fillDag();
      expect(keptWord()?.draft.inputs).toMatchObject({ word: 'דג', wordPointed: 'דָּג' });
      await addToDeck(requests);
      expect(keptWord()).toBeUndefined();
    });

    test('is kept with its note once it is changed after it is added', async () => {
      const requests = await renderPage();
      await fillDag();
      await addToDeck(requests);
      await addComment();
      await typeInto(noteField('Comments'), 'freshwater');
      expect(keptWord()).toMatchObject({
        note: { noteId: 1 },
        draft: { edits: { comments: 'freshwater' } },
      });
    });

    test('is kept when it is changed while Anki adds it', async () => {
      const { reply, send } = heldReply<Response>();
      const requests = await renderPage({ addNote: (body) => reply(body) });
      await fillDag();
      await fireEvent.click(screen.getByRole('button', { name: 'Check and add' }));
      await claudeAnswered();
      await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
      await waitFor(() => expect(addRequests(requests)).toHaveLength(1));
      await addComment();
      await typeInto(noteField('Comments'), 'freshwater');
      send(Response.json({ noteId: 1, mod: 1, fields: {} }));
      await screen.findByText('Added to the deck.');
      expect(keptWord()).toMatchObject({
        note: { noteId: 1 },
        draft: { edits: { comments: 'freshwater' } },
      });
    });

    test('is dropped when the learner starts another', async () => {
      await renderPageFindingKelev();
      await clickFoundNote();
      await screen.findByRole('heading', { name: 'Editing כֶּלֶב' });
      expect(keptWord()).toBeUndefined();
      await typeInto(input('English meaning'), 'hound');
      expect(keptWord()?.note).toEqual(kelev);
      await replaceWithNewWord();
      expect(keptWord()).toBeUndefined();
    });
  });

  describe('opened with a restored word', () => {
    function hound(note: LoadedNote | undefined): WordInProgress {
      const draft = emptyCardDraft();
      draft.inputs = { ...draft.inputs, word: 'כלב', meanings: [{ english: 'hound' }] };
      return { note, draft, picked: undefined };
    }

    test('goes on with it, and offers a new word instead', async () => {
      await renderPage({}, hound(undefined));
      expect(input('Hebrew word, without niqqud').value).toBe('כלב');
      expect(input('English meaning').value).toBe('hound');
      expect(screen.getByText('New word')).toBeTruthy();
      expect(keptWord()).toEqual(hound(undefined));

      await replaceWithNewWord();
      expect(input('Hebrew word, without niqqud').value).toBe('');
      expect(keptWord()).toBeUndefined();
      expect(screen.queryByRole('button', { name: 'Start a new word' })).toBeNull();
    });

    test('goes on editing its note, marking what changed', async () => {
      await renderPage({ notes: [kelev] }, hound(kelev));
      expect(screen.getByRole('heading', { name: /^Editing/ })).toBeTruthy();
      expect(input('English meaning').value).toBe('hound');
      expect(screen.getAllByText('dog').length).toBeGreaterThan(0);
    });
  });

  describe('on Start a new word while editing', () => {
    test('starts a new note with every input blank', async () => {
      await renderPageFindingKelev();
      await clickFoundNote();
      await screen.findByRole('heading', { name: 'Editing כֶּלֶב' });
      await fireEvent.click(screen.getByRole('button', { name: 'Start a new word' }));

      expect(screen.queryByRole('heading', { name: /^Editing/ })).toBeNull();
      expect(input('Hebrew word, without niqqud').value).toBe('');
      expect(input('English meaning').value).toBe('');
    });

    test('asks first once something is typed, and keeps it when cancelled', async () => {
      await renderPageFindingKelev();
      await clickFoundNote();
      await screen.findByRole('heading', { name: 'Editing כֶּלֶב' });
      await typeInto(input('English meaning'), 'hound');
      await fireEvent.click(screen.getByRole('button', { name: 'Start a new word' }));

      expect(screen.getByRole('alert').textContent).toBe(
        "Starting a new word would replace what you've typed here.",
      );
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Replace and start' }),
      );
      await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(input('English meaning').value).toBe('hound');
      expect(screen.getByRole('button', { name: 'Start a new word' })).toBeTruthy();
    });

    test('asks first once only the word is retyped', async () => {
      await renderPage(
        { notes: [kelev] },
        { note: kelev, draft: draftFromNote(kelev.fields), picked: undefined },
      );
      await typeInto(input('Hebrew word, without niqqud'), 'כלבה');
      await fireEvent.click(screen.getByRole('button', { name: 'Start a new word' }));
      expect(screen.getByRole('button', { name: 'Replace and start' })).toBeTruthy();
    });

    describe('once a save leaves nothing to lose', () => {
      async function editAndSave({ asking }: { asking: boolean }) {
        await renderPageFindingKelev();
        await clickFoundNote();
        await screen.findByRole('heading', { name: 'Editing כֶּלֶב' });
        await typeInto(input('English meaning'), 'hound');
        // The deck's old note names none, and a save needs one.
        await choosePartOfSpeech('Other');
        if (asking) {
          await fireEvent.click(screen.getByRole('button', { name: 'Start a new word' }));
          expect(screen.getByRole('button', { name: 'Replace and start' })).toBeTruthy();
        }
        await fireEvent.click(screen.getByRole('button', { name: 'Check and save' }));
        await claudeAnswered();
        await fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
        await screen.findByText('Saved to Anki.');
      }

      test('starts without asking', async () => {
        await editAndSave({ asking: false });
        await fireEvent.click(screen.getByRole('button', { name: 'Start a new word' }));
        expect(await screen.findByRole('heading', { name: 'New word' })).toBeTruthy();
      });

      test('takes back the question, and typing again does not bring it back', async () => {
        await editAndSave({ asking: true });
        expect(screen.queryByRole('button', { name: 'Replace and start' })).toBeNull();
        await typeInto(input('English meaning'), 'puppy');
        expect(screen.queryByRole('button', { name: 'Replace and start' })).toBeNull();
      });
    });
  });
});
