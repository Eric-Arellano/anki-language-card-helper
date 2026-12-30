// @vitest-environment jsdom

import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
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
  typeExample,
  typeInto,
} from './testing/editor-page.ts';
import { suggestRequests } from './testing/requests-made.ts';
import { heldReply, throwClaudeDeclined } from './testing/stub-addon.ts';

// As Claude's suggestions come back for סֵפֶר, from the captured reply in `tests/fixtures/claude/`.
const seferSuggestions: Suggestions = {
  examples: [
    { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
    { hebrew: 'ספר בישול', english: 'cookbook' },
    { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
  ],
};

const EXAMPLES = 'Examples';
const newBook = { hebrew: 'ספר חדש.', english: 'A new book.' };

function suggestButton() {
  return screen.getByRole('button', { name: 'Write with Claude' }) as HTMLButtonElement;
}

function querySuggestButton() {
  return screen.queryByRole('button', { name: 'Write with Claude' });
}

function isMarkedSuggested(fieldName: string): boolean {
  return descriptions(noteField(fieldName)).includes('Suggested');
}

async function renderWithSuggestions(replies: ConnectedReplies = {}) {
  return renderConnectedEditor({
    suggest: () => seferSuggestions,
    ...replies,
  });
}

async function fillSefer() {
  await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });
  await chooseNoun('Masculine');
}

// The button changes its label once Claude has written, and goes away for the learner's own examples.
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
      expect(examples.contains(suggestButton())).toBe(true);
      expect(exampleRows()).toEqual([]);

      suggestButton().focus();
      await clickSuggest();
      expect(exampleRows()).toEqual(seferSuggestions.examples);
      const done = screen.getByRole<HTMLButtonElement>('button', { name: '✓ Written by Claude' });
      expect(done.disabled).toBe(true);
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
      await screen.findByRole('button', { name: '✓ Written by Claude' });
      expect(document.activeElement).toBe(input('English meaning'));
    });

    test('is not offered once the learner writes an example', async () => {
      await renderWithSuggestions();
      await fillSefer();
      await addExample();
      expect(document.activeElement).toBe(input('Example 1 in Hebrew'));
      expect(suggestButton().disabled).toBe(false);
      await typeExample(1, newBook);
      expect(querySuggestButton()).toBeNull();
    });

    test('says what asking costs, before the status line, which is blank until asked', async () => {
      await renderWithSuggestions();
      await fillSefer();
      expect(descriptions(suggestButton())).toEqual([CLAUDE_CALL_COST, '']);
    });

    test('says what it does in a tooltip', async () => {
      await renderWithSuggestions();
      await fillSefer();
      expect(suggestButton().title).toBe(
        'Claude writes examples for you. What Claude writes is marked “Suggested” until you edit it.',
      );
    });

    test('asks with the word, its niqqud, its part of speech, its meanings and its forms', async () => {
      await renderWithSuggestions();
      await fillSefer();
      await typeInto(input('Masculine plural, with niqqud'), 'סְפָרִים');
      await clickSuggest();
      expect(suggestRequests()).toEqual([
        {
          word: 'ספר',
          pointed: 'סֵפֶר',
          partOfSpeech: 'noun',
          meanings: [{ english: 'book' }],
          forms: [{ label: 'plural', form: 'סְפָרִים' }],
        },
      ]);
    });

    test('leaves examples typed before the reply lands', async () => {
      const { reply: suggest, send } = heldReply<Suggestions>();
      await renderWithSuggestions({ suggest });
      await fillSefer();
      await fireEvent.click(suggestButton());
      expect(suggestButton().disabled).toBe(true);
      await typeExample(1, newBook);
      send(seferSuggestions);
      await answered();
      expect(exampleRows()).toEqual([newBook]);
    });

    describe('the Suggested badge', () => {
      test('marks the examples Claude wrote, until one is edited', async () => {
        await renderWithSuggestions();
        await fillSefer();
        await clickSuggest();
        expect(isMarkedSuggested(EXAMPLES)).toBe(true);

        await typeInto(input('Example 1 in English'), 'I’m reading a good book');
        expect(isMarkedSuggested(EXAMPLES)).toBe(false);
      });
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
        await fillInputs({ word: 'לשמור', pointed: 'לִשְׁמֹר', gloss: 'to keep' });
        await choosePartOfSpeech('Verb');
        expect(suggestButton().disabled).toBe(true);
        expect(descriptions(suggestButton())).toEqual([
          CLAUDE_CALL_COST,
          'Click “Improve with Claude” to fill in each preposition first, or choose them yourself.',
        ]);

        await choosePreposition('to keep', 'אֶת');
        await clickSuggest();
        expect(suggestRequests()).toEqual([
          {
            word: 'לשמור',
            pointed: 'לִשְׁמֹר',
            partOfSpeech: 'verb',
            meanings: [{ english: 'to keep', preposition: 'את' }],
            forms: [],
          },
        ]);
      });
    });

    describe('before there is a word and a meaning', () => {
      test('is disabled, saying why', async () => {
        await renderWithSuggestions();
        await chooseNoun('Masculine');
        expect(suggestButton().disabled).toBe(true);
        expect(descriptions(suggestButton())).toEqual([
          CLAUDE_CALL_COST,
          'Type the word and a meaning first.',
        ]);
      });
    });
  });
});
