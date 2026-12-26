// @vitest-environment jsdom

import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { RouteError } from '#lib/api/http.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import {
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
import { heldReply, suggestRequests, throwClaudeDeclined } from './testing/stub-addon.ts';

// As Claude's suggestions come back for סֵפֶר, from the captured reply in `tests/fixtures/claude/`.
const seferSuggestions: Suggestions = {
  examples: [
    { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
    { hebrew: 'ספר בישול', english: 'cookbook' },
    { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
  ],
  readingContext: 'קראתי ספר',
};

const EXAMPLES = 'Examples';
const newBook = { hebrew: 'ספר חדש.', english: 'A new book.' };
const blankRow = [{ hebrew: '', english: '' }];
const PRODUCTION_CONTEXT = 'Hint for remembering the Hebrew';
const READING_CONTEXT = 'Hint for reading the Hebrew';

function suggestButton() {
  return screen.getByRole('button', { name: 'Suggest with Claude' }) as HTMLButtonElement;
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

async function answered() {
  await waitFor(() => expect(suggestButton().getAttribute('aria-busy')).toBe('false'));
}

async function clickSuggest() {
  await fireEvent.click(suggestButton());
  await answered();
}

describe('CardEditor', () => {
  describe('suggesting', () => {
    test('is offered in the section it fills', async () => {
      await renderWithSuggestions();
      await fillSefer();
      const section = screen.getByRole('region', { name: 'Hints and examples' });
      expect(within(section).getByRole('button', { name: 'Suggest with Claude' })).toBe(
        suggestButton(),
      );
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
        'Claude fills the blank hints and examples. Each one is marked “Suggested” until you edit it.',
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

    test('fills only what is still blank when the reply lands', async () => {
      const { reply: suggest, send } = heldReply<Suggestions>();
      await renderWithSuggestions({ suggest });
      await fillSefer();
      await fireEvent.click(suggestButton());
      expect(suggestButton().disabled).toBe(true);
      await typeExample(1, newBook);
      send(seferSuggestions);
      await answered();
      expect(exampleRows()).toEqual([newBook]);
      expect(noteField(READING_CONTEXT).value).toBe('קראתי ספר');
    });

    describe('the Suggested badge', () => {
      test('marks each field Claude filled, until it is edited', async () => {
        await renderWithSuggestions();
        await fillSefer();
        await clickSuggest();
        expect(isMarkedSuggested(EXAMPLES)).toBe(true);
        expect(isMarkedSuggested(READING_CONTEXT)).toBe(true);
        expect(isMarkedSuggested(PRODUCTION_CONTEXT)).toBe(false);

        await typeInto(input('Example 1 in English'), 'I’m reading a good book');
        expect(isMarkedSuggested(EXAMPLES)).toBe(false);
        expect(isMarkedSuggested(READING_CONTEXT)).toBe(true);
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
        expect(exampleRows()).toEqual(blankRow);
      });
    });

    describe('when Claude has nothing for the blank fields', () => {
      test('says so', async () => {
        await renderWithSuggestions({ suggest: () => ({}) });
        await fillSefer();
        await clickSuggest();
        expect(screen.getByText('Claude had nothing to add to the blank fields.')).toBeTruthy();
      });
    });

    describe('when the call fails', () => {
      test('says why, and fills nothing', async () => {
        await renderWithSuggestions({
          suggest: throwClaudeDeclined,
        });
        await fillSefer();
        await clickSuggest();
        expect(screen.getByText(/Claude couldn't suggest/).textContent).toBe(
          "Claude couldn't suggest hints and examples. Claude declined to answer.",
        );
        expect(exampleRows()).toEqual(blankRow);
        expect(suggestButton().disabled).toBe(false);
      });

      test('offers the details for whoever set up the app, when there are some', async () => {
        const details = "There's no dictionary index yet. Run pnpm build-index.";
        const writeText = vi.fn(async () => {});
        vi.stubGlobal(
          'navigator',
          Object.create(navigator, { clipboard: { value: { writeText } } }),
        );
        await renderWithSuggestions({
          suggest: () => {
            throw new RouteError(
              { message: "This app can't look words up in Wiktionary yet.", details },
              503,
            );
          },
        });
        await fillSefer();
        await clickSuggest();

        await fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));
        expect(writeText).toHaveBeenCalledWith(details);
        expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
      });

      test('shows the details to copy by hand when the clipboard refuses', async () => {
        const details = "There's no dictionary index yet. Run pnpm build-index.";
        const writeText = vi.fn(async () => {
          throw new Error('Refused');
        });
        vi.stubGlobal(
          'navigator',
          Object.create(navigator, { clipboard: { value: { writeText } } }),
        );
        await renderWithSuggestions({
          suggest: () => {
            throw new RouteError(
              { message: "This app can't look words up in Wiktionary yet.", details },
              503,
            );
          },
        });
        await fillSefer();
        await clickSuggest();

        await fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));
        expect(await screen.findByText(details)).toBeTruthy();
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
          'Choose a preposition for each meaning first.',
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
