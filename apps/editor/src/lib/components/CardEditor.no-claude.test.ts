// @vitest-environment jsdom
import { screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addButton,
  addExample,
  CARDS_FOR_DAG,
  choosePartOfSpeech,
  descriptions,
  fillDag,
  fillInputs,
  input,
  pressCmdEnter,
  readingsLookedUp,
  renderEditor,
  renderWithoutKey,
  typeInto,
  wholeText,
  wordInput,
} from './testing/editor-page.ts';
import { checkRequests, meaningsRequests, suggestRequests } from './testing/requests-made.ts';
import { stubAddon } from './testing/stub-addon.ts';

function claudeRequests() {
  return [...suggestRequests(), ...meaningsRequests(), ...checkRequests()];
}

function buttonNames(): string[] {
  return screen.getAllByRole('button').map((button) => button.textContent?.trim() ?? '');
}

describe('CardEditor', () => {
  describe('without a Claude key', () => {
    test('says once, in the header, that Claude is off', async () => {
      await renderWithoutKey();
      expect(
        screen
          .getAllByText(/Claude is off/)
          .map((line) => line.textContent?.replace(/\s+/g, ' ').trim()),
      ).toEqual([
        'Claude is off. Claude could suggest examples and check each word, for ~$0.02 a click. Set up Claude in Settings.',
      ]);
    });

    test('offers nothing that asks Claude, even for a verb', async () => {
      await renderWithoutKey();
      await fillInputs({ word: 'דיבר', pointed: 'דִּבֵּר', gloss: 'speak' });
      await choosePartOfSpeech('Verb');

      expect(screen.getByRole('button', { name: '+ Add an example sentence' })).toBeTruthy();
      expect(buttonNames().filter((name) => /Claude|[Cc]heck/.test(name))).toEqual([]);
      expect(screen.queryByText(CLAUDE_CALL_COST)).toBeNull();
      expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
    });

    test("offers another site in place of each of Claude's buttons", async () => {
      await renderWithoutKey();
      await typeInto(wordInput(), 'לחכות');
      await choosePartOfSpeech('Verb');
      await addExample();

      const meanings = within(screen.getByRole('region', { name: 'Meanings' }));
      expect(meanings.getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
        'Prepositions on Pealim',
      ]);
      expect(
        screen.getAllByRole('link', { name: /Tatoeba/ }).map((link) => link.textContent?.trim()),
      ).toEqual(['Sentences on Tatoeba']);
    });

    test('adds a note through the review, without asking Claude', async () => {
      await renderWithoutKey();
      await fillDag();
      await pressCmdEnter();
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
      expect(screen.queryByRole('region', { name: "Claude's check" })).toBeNull();

      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(claudeRequests()).toEqual([]);
    });

    test('saves an edit through the review, without asking Claude', async () => {
      await renderWithoutKey(kelevNote());
      await typeInto(input('English meaning'), 'hound');
      expect(buttonNames().filter((name) => /Claude|[Cc]heck/.test(name))).toEqual([]);
      expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
      await pressCmdEnter();
      expect(screen.getByText('Saving will change these fields in Anki:')).toBeTruthy();

      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(claudeRequests()).toEqual([]);
    });
  });

  describe('when Claude turns off', () => {
    test("keeps the focus on the save bar's first button", async () => {
      stubAddon();
      const { rerender } = renderEditor();
      await fillDag();
      await readingsLookedUp();
      const button = addButton();
      button.focus();

      await rerender({ claude: { kind: 'noCredit' } });
      expect(document.activeElement).toBe(button);
      expect(screen.getByRole('button', { name: 'Add' })).toBe(button);
      expect(descriptions(button)).toEqual([]);
    });
  });
});
