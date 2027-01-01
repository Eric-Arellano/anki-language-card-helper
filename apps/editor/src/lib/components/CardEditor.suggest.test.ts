// @vitest-environment jsdom

import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { examplesToAnkiFieldHtml } from '@anki-hebrew/card/examples.ts';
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
import { suggestRequests } from './testing/requests-made.ts';
import { heldReply, stubAddon, throwClaudeDeclined } from './testing/stub-addon.ts';

// As Claude's suggestions come back for סֵפֶר, from the captured reply in `tests/fixtures/claude/`.
const seferSuggestions: Suggestions = {
  examples: [
    { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
    { hebrew: 'ספר בישול', english: 'cookbook' },
    { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
  ],
};

const EXAMPLES = 'Examples';
const SUGGEST = /^(Write|Add more) with Claude$/;
const newBook = { hebrew: 'ספר חדש.', english: 'A new book.' };

function suggestButton() {
  return screen.getByRole('button', { name: SUGGEST }) as HTMLButtonElement;
}

function querySuggestButton() {
  return screen.queryByRole('button', { name: SUGGEST });
}

async function renderWithSuggestions(replies: ConnectedReplies = {}) {
  return renderConnectedEditor({
    suggest: () => seferSuggestions,
    ...replies,
  });
}

async function fillSefer() {
  await fillInputs({ word: 'ספר', wordPointed: 'סֵפֶר', gloss: 'book' });
  await chooseNoun('Masculine');
}

// The button changes its label once Claude has written.
async function answered() {
  await waitFor(() => expect(querySuggestButton()?.getAttribute('aria-busy')).not.toBe('true'));
}

async function clickSuggest() {
  await fireEvent.click(suggestButton());
  await answered();
}

describe('CardEditor', () => {
  describe('suggesting', () => {
    test('opens the examples it writes, and keeps the button to say so', async () => {
      await renderWithSuggestions();
      await fillSefer();
      const examples = noteField(EXAMPLES);
      expect(examples.contains(screen.getByRole('button', { name: 'Write with Claude' }))).toBe(
        true,
      );
      expect(exampleRows()).toEqual([]);

      suggestButton().focus();
      await clickSuggest();
      expect(exampleRows()).toEqual(seferSuggestions.examples);
      const done = screen.getByRole<HTMLButtonElement>('button', { name: '✓ Added by Claude' });
      expect(done.disabled).toBe(true);
      expect(descriptions(examples)).toEqual([]);
      await waitFor(() => expect(document.activeElement).toBe(examples));
    });

    test('leaves the focus where the learner moved it', async () => {
      const { reply: suggest, send } = heldReply<Suggestions>();
      await renderWithSuggestions({ suggest });
      await fillSefer();
      suggestButton().focus();
      await fireEvent.click(suggestButton());
      input('English meaning').focus();
      send(seferSuggestions);
      await screen.findByRole('button', { name: '✓ Added by Claude' });
      expect(document.activeElement).toBe(input('English meaning'));
    });

    test('takes no focus that the examples didn’t have', async () => {
      await renderWithSuggestions();
      await fillSefer();
      input('Hebrew word, without niqqud').blur();
      await clickSuggest();
      await screen.findByRole('button', { name: '✓ Added by Claude' });
      expect(document.activeElement).toBe(document.body);
    });

    test('asks with the forms typed into Forms', async () => {
      await renderWithSuggestions();
      await fillInputs({ word: 'לפני', wordPointed: 'לִפְנֵי', gloss: 'before' });
      await choosePartOfSpeech('Preposition');
      await typeInto(noteField('Other forms'), 'me: לְפָנַי');
      await clickSuggest();
      expect(suggestRequests().map(({ forms }) => forms)).toEqual([
        [{ label: 'me', form: 'לְפָנַי' }],
      ]);
    });

    test('adds its examples after one typed before the reply lands', async () => {
      const { reply: suggest, send } = heldReply<Suggestions>();
      await renderWithSuggestions({ suggest });
      await fillSefer();
      await fireEvent.click(suggestButton());
      await addExample();
      expect(document.activeElement).toBe(input('Example 1 in Hebrew'));
      await typeExample(1, newBook);
      expect(suggestButton().disabled).toBe(true);
      expect(suggestButton().getAttribute('aria-busy')).toBe('true');
      expect(descriptions(suggestButton())).toEqual([EXAMPLES_COST, 'Asking Claude…']);
      send(seferSuggestions);
      await waitFor(() => expect(querySuggestButton()).toBeNull());
      expect(exampleRows()).toEqual([newBook, ...(seferSuggestions.examples ?? [])]);
    });

    test('adds to the examples of a word opened from Anki, until one changes', async () => {
      const held = [{ hebrew: 'הכלב שלי גדול.', english: 'My dog is big.' }];
      const note = kelevNote({ Examples: examplesToAnkiFieldHtml(held, { forms: ['כלב'] }) });
      await renderConnectedEditor({ suggest: () => ({ examples: [newBook] }) }, note);
      expect(screen.getByRole('button', { name: 'Add more with Claude' })).toBeTruthy();
      await clickSuggest();
      expect(suggestRequests().map(({ examples }) => examples)).toEqual([held]);
      expect(exampleRows()).toEqual([...held, newBook]);
      expect(screen.getByRole('button', { name: '✓ Added by Claude' })).toBeTruthy();

      await typeInto(input('Example 1 in English'), 'My dog is huge.');
      expect(suggestButton().disabled).toBe(false);
    });

    describe('when the word changes while Claude answers', () => {
      test('fills nothing, saying why', async () => {
        const { reply: suggest, send } = heldReply<Suggestions>();
        await renderWithSuggestions({ suggest });
        await fillSefer();
        await fireEvent.click(suggestButton());
        await typeInto(input('English meaning'), 'barber');
        send(seferSuggestions);
        await screen.findByText(/while Claude was answering/);
        expect(exampleRows()).toEqual([]);
      });
    });

    describe('when Claude has no examples', () => {
      test('says so', async () => {
        await renderWithSuggestions({ suggest: () => ({}) });
        await fillSefer();
        await clickSuggest();
        expect(screen.getByText('Claude added no examples.')).toBeTruthy();
      });
    });

    describe('when the call fails', () => {
      test('says why, and fills nothing', async () => {
        await renderWithSuggestions({
          suggest: throwClaudeDeclined,
        });
        await fillSefer();
        await clickSuggest();
        expect(screen.getByText(/Claude couldn't write/).textContent).toBe(
          "Claude couldn't write examples. Claude declined to answer.",
        );
        expect(exampleRows()).toEqual([]);
        expect(suggestButton().disabled).toBe(false);
      });

      test('says that Claude is off, once it is', async () => {
        const access: ClaudeAccess = { kind: 'noCredit' };
        stubAddon({
          suggest: () => {
            throw new ClaudeOffError(access);
          },
        });
        const onclaudeoff = vi.fn();
        renderEditor({ onclaudeoff });
        await fillSefer();
        await clickSuggest();
        expect(onclaudeoff).toHaveBeenCalledExactlyOnceWith(access);
      });

      test('offers the details of a bug', async () => {
        const details = 'The add-on has no dictionary index.';
        const writeText = vi.fn(async () => {});
        vi.stubGlobal(
          'navigator',
          Object.create(navigator, { clipboard: { value: { writeText } } }),
        );
        await renderWithSuggestions({
          suggest: () => {
            throw new AddonError({ details }, 503);
          },
        });
        await fillSefer();
        await clickSuggest();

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
        await renderWithSuggestions({
          suggest: () => {
            throw new AddonError({ details }, 503);
          },
        });
        await fillSefer();
        await clickSuggest();

        await fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));
        expect(await screen.findByText(`AddonError: ${details}`)).toBeTruthy();
      });
    });

    describe('for a verb', () => {
      test('waits for a preposition, then asks with it', async () => {
        await renderWithSuggestions();
        await fillInputs({ word: 'לשמור', wordPointed: 'לִשְׁמֹר', gloss: 'to keep' });
        await choosePartOfSpeech('Verb');
        expect(suggestButton().disabled).toBe(true);
        expect(descriptions(suggestButton())).toEqual([
          EXAMPLES_COST,
          'Click “Improve with Claude” to fill in each preposition first, or choose them yourself.',
        ]);

        await choosePreposition('to keep', 'אֶת');
        await clickSuggest();
        expect(suggestRequests()).toEqual([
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
