// @vitest-environment jsdom

import { type Example, examplesToAnkiFieldHtml } from '@anki-hebrew/card/examples.ts';
import { type ClaudeAccess, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { EXAMPLES_COST } from '#lib/claude-cost.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addExample,
  type ConnectedReplies,
  chooseNoun,
  choosePartOfSpeech,
  choosePreposition,
  descriptions,
  exampleRows,
  fillInputs,
  input,
  noteField,
  renderConnectedEditor,
  renderEditor,
  typeExample,
  typeInto,
} from './testing/editor-page.ts';
import { examplesRequests } from './testing/requests-made.ts';
import { heldReply, stubAddon, throwClaudeDeclined } from './testing/stub-addon.ts';

// As Claude's examples come back for סֵפֶר, from the captured reply in `tests/fixtures/claude/`.
const seferExamples: Example[] = [
  { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
  { hebrew: 'ספר בישול', english: 'cookbook' },
  { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
];

const EXAMPLES = 'Examples';
const WRITE = /^(Write|Add more) with Claude$/;
const newBook = { hebrew: 'ספר חדש.', english: 'A new book.' };

function writeButton() {
  return screen.getByRole('button', { name: WRITE }) as HTMLButtonElement;
}

function queryWriteButton() {
  return screen.queryByRole('button', { name: WRITE });
}

async function renderWithExamples(replies: ConnectedReplies = {}) {
  return renderConnectedEditor({
    writeExamples: () => seferExamples,
    ...replies,
  });
}

async function fillSefer() {
  await fillInputs({ word: 'ספר', wordPointed: 'סֵפֶר', gloss: 'book' });
  await chooseNoun('Masculine');
}

// The button changes its label once Claude has written.
async function answered() {
  await waitFor(() => expect(queryWriteButton()?.getAttribute('aria-busy')).not.toBe('true'));
}

async function clickWrite() {
  await fireEvent.click(writeButton());
  await answered();
}

describe('CardEditor', () => {
  describe('writing examples with Claude', () => {
    test('opens the examples it writes, and keeps the button to say so', async () => {
      await renderWithExamples();
      await fillSefer();
      const examples = noteField(EXAMPLES);
      expect(examples.contains(screen.getByRole('button', { name: 'Write with Claude' }))).toBe(
        true,
      );
      expect(exampleRows()).toEqual([]);

      writeButton().focus();
      await clickWrite();
      expect(exampleRows()).toEqual(seferExamples);
      const done = screen.getByRole<HTMLButtonElement>('button', { name: '✓ Added by Claude' });
      expect(done.disabled).toBe(true);
      expect(descriptions(examples)).toEqual([]);
      await waitFor(() => expect(document.activeElement).toBe(examples));
    });

    test('leaves the focus where the learner moved it', async () => {
      const { reply: writeExamples, send } = heldReply<Example[]>();
      await renderWithExamples({ writeExamples });
      await fillSefer();
      writeButton().focus();
      await fireEvent.click(writeButton());
      input('English meaning').focus();
      send(seferExamples);
      await screen.findByRole('button', { name: '✓ Added by Claude' });
      expect(document.activeElement).toBe(input('English meaning'));
    });

    test('takes no focus that the examples didn’t have', async () => {
      await renderWithExamples();
      await fillSefer();
      input('Hebrew word, without niqqud').blur();
      await clickWrite();
      await screen.findByRole('button', { name: '✓ Added by Claude' });
      expect(document.activeElement).toBe(document.body);
    });

    test('asks with the forms typed into Forms', async () => {
      await renderWithExamples();
      await fillInputs({ word: 'לפני', wordPointed: 'לִפְנֵי', gloss: 'before' });
      await choosePartOfSpeech('Preposition');
      await typeInto(noteField('Other forms'), 'me: לְפָנַי');
      await clickWrite();
      expect(examplesRequests().map(({ forms }) => forms)).toEqual([
        [{ label: 'me', form: 'לְפָנַי' }],
      ]);
    });

    test('adds its examples after one typed before the reply lands', async () => {
      const { reply: writeExamples, send } = heldReply<Example[]>();
      await renderWithExamples({ writeExamples });
      await fillSefer();
      await fireEvent.click(writeButton());
      await addExample();
      expect(document.activeElement).toBe(input('Example 1 in Hebrew'));
      await typeExample(1, newBook);
      expect(writeButton().disabled).toBe(true);
      expect(writeButton().getAttribute('aria-busy')).toBe('true');
      expect(descriptions(writeButton())).toEqual([EXAMPLES_COST, 'Asking Claude…']);
      send(seferExamples);
      await waitFor(() => expect(queryWriteButton()).toBeNull());
      expect(exampleRows()).toEqual([newBook, ...seferExamples]);
    });

    test('adds to the examples of a word opened from Anki, until one changes', async () => {
      const held = [{ hebrew: 'הכלב שלי גדול.', english: 'My dog is big.' }];
      const note = kelevNote({ Examples: examplesToAnkiFieldHtml(held, { forms: ['כלב'] }) });
      await renderConnectedEditor({ writeExamples: () => [newBook] }, note);
      expect(screen.getByRole('button', { name: 'Add more with Claude' })).toBeTruthy();
      await clickWrite();
      expect(examplesRequests().map(({ examples }) => examples)).toEqual([held]);
      expect(exampleRows()).toEqual([...held, newBook]);
      expect(screen.getByRole('button', { name: '✓ Added by Claude' })).toBeTruthy();

      await typeInto(input('Example 1 in English'), 'My dog is huge.');
      expect(writeButton().disabled).toBe(false);
    });

    describe('when the word changes while Claude answers', () => {
      test('fills nothing, saying why', async () => {
        const { reply: writeExamples, send } = heldReply<Example[]>();
        await renderWithExamples({ writeExamples });
        await fillSefer();
        await fireEvent.click(writeButton());
        await typeInto(input('English meaning'), 'barber');
        send(seferExamples);
        await screen.findByText(/while Claude was answering/);
        expect(exampleRows()).toEqual([]);
      });
    });

    describe('when Claude has no examples', () => {
      test('says so', async () => {
        await renderWithExamples({ writeExamples: () => [] });
        await fillSefer();
        await clickWrite();
        expect(screen.getByText('Claude added no examples.')).toBeTruthy();
      });
    });

    describe('when the call fails', () => {
      test('says why, and fills nothing', async () => {
        await renderWithExamples({
          writeExamples: throwClaudeDeclined,
        });
        await fillSefer();
        await clickWrite();
        expect(screen.getByText(/Claude couldn't write/).textContent).toBe(
          "Claude couldn't write examples. Claude declined to answer.",
        );
        expect(exampleRows()).toEqual([]);
        expect(writeButton().disabled).toBe(false);
      });

      test('says that Claude is off, once it is', async () => {
        const access: ClaudeAccess = { kind: 'noCredit' };
        stubAddon({
          writeExamples: () => {
            throw new ClaudeOffError(access);
          },
        });
        const onclaudeoff = vi.fn();
        renderEditor({ onclaudeoff });
        await fillSefer();
        await clickWrite();
        expect(onclaudeoff).toHaveBeenCalledExactlyOnceWith(access);
      });

      test('offers the details of a bug', async () => {
        const details = 'The add-on has no dictionary index.';
        const writeText = vi.fn(async () => {});
        vi.stubGlobal(
          'navigator',
          Object.create(navigator, { clipboard: { value: { writeText } } }),
        );
        await renderWithExamples({
          writeExamples: () => {
            throw new AddonError({ details }, 503);
          },
        });
        await fillSefer();
        await clickWrite();

        await fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));
        expect(writeText).toHaveBeenCalledWith(`AddonError: ${details}`);
        expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
      });

      test('shows the details to copy by hand when the clipboard refuses', async () => {
        const details = 'The add-on has no dictionary index.';
        const writeText = vi.fn(async () => {
          throw new Error('Refused');
        });
        vi.stubGlobal(
          'navigator',
          Object.create(navigator, { clipboard: { value: { writeText } } }),
        );
        await renderWithExamples({
          writeExamples: () => {
            throw new AddonError({ details }, 503);
          },
        });
        await fillSefer();
        await clickWrite();

        await fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));
        expect(await screen.findByText(`AddonError: ${details}`)).toBeTruthy();
      });
    });

    describe('for a verb', () => {
      test('waits for a preposition, then asks with it', async () => {
        await renderWithExamples();
        await fillInputs({ word: 'לשמור', wordPointed: 'לִשְׁמֹר', gloss: 'to keep' });
        await choosePartOfSpeech('Verb');
        expect(writeButton().disabled).toBe(true);
        expect(descriptions(writeButton())).toEqual([
          EXAMPLES_COST,
          'Click “Improve with Claude” to fill in each preposition first, or choose them yourself.',
        ]);

        await choosePreposition('to keep', 'אֶת');
        await clickWrite();
        expect(examplesRequests()).toEqual([
          {
            word: 'לשמור',
            wordPointed: 'לִשְׁמֹר',
            partOfSpeech: 'verb',
            meanings: [{ english: 'to keep', preposition: 'את' }],
            forms: [],
            examples: [],
          },
        ]);
      });
    });
  });
});
