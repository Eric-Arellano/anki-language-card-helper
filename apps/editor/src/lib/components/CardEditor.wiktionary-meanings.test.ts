// @vitest-environment jsdom

import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import {
  addMeaningButton,
  englishMeanings,
  input,
  offeredMeanings,
  pickEntry,
  removeMeaning,
  renderConnectedEditor,
  typeInto,
} from './testing/editor-page.ts';
import { foundInDictionary } from './testing/stub-addon.ts';

const amarEntry = realEntry('אמר', 'verb');
const chikaEntry = realEntry('חיכה', 'verb');

async function renderAndPick(entry: DictionaryCandidate) {
  await renderConnectedEditor({ lookup: foundInDictionary(entry) });
  await pickEntry(entry);
}

describe('CardEditor', () => {
  describe("with Wiktionary's meanings of the entry picked", () => {
    test('starts each one on the card, and offers again one taken off', async () => {
      await renderAndPick(amarEntry);
      expect(englishMeanings()).toEqual(['to say, tell', 'to intend', 'to mean']);
      expect(offeredMeanings()).toEqual([]);

      await removeMeaning('to say, tell');
      expect(englishMeanings()).toEqual(['to intend', 'to mean']);
      expect(offeredMeanings()).toEqual(['to say, tell']);

      await fireEvent.click(addMeaningButton('to say, tell'));
      expect(englishMeanings()).toEqual(['to intend', 'to mean', 'to say, tell']);
      expect(offeredMeanings()).toEqual([]);
    });

    test('leaves a blank row once all are taken off, which the save bar links to', async () => {
      await renderAndPick(amarEntry);
      for (const name of ['to say, tell', 'to intend', 'to mean']) await removeMeaning(name);
      expect(englishMeanings()).toEqual(['']);
      await fireEvent.click(screen.getByRole('link', { name: 'English meaning' }));
      expect(document.activeElement).toBe(input('English meaning'));
    });

    test("offers an emptied one in Wiktionary's wording", async () => {
      await renderAndPick(amarEntry);
      await typeInto(input('English meaning 3'), '');
      await removeMeaning('');
      expect(offeredMeanings()).toEqual(['to mean']);
    });

    test('moves the focus to the button that undoes a removal, and on through the offers', async () => {
      await renderAndPick(amarEntry);
      await removeMeaning('to say, tell');
      await removeMeaning('to mean');
      await waitFor(() => expect(document.activeElement).toBe(addMeaningButton('to mean')));

      await fireEvent.click(addMeaningButton('to say, tell'));
      await waitFor(() => expect(document.activeElement).toBe(addMeaningButton('to mean')));
      await fireEvent.click(addMeaningButton('to mean'));
      await waitFor(() => expect(document.activeElement).toBe(input('English meaning 3')));
    });

    test('keeps the focus on the arrows of a meaning as it moves', async () => {
      await renderAndPick(amarEntry);
      const last = screen.getByRole('button', { name: 'Move English meaning 3 up' });
      last.focus();
      await fireEvent.click(last);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Move English meaning 2 up');

      await fireEvent.click(last);
      expect(englishMeanings()).toEqual(['to mean', 'to say, tell', 'to intend']);
      const down = screen.getByRole('button', { name: 'Move English meaning down' });
      expect(document.activeElement).toBe(down);

      await fireEvent.click(down);
      expect(document.activeElement?.getAttribute('aria-label')).toBe(
        'Move English meaning 2 down',
      );
      await fireEvent.click(down);
      expect(englishMeanings()).toEqual(['to say, tell', 'to intend', 'to mean']);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Move English meaning 3 up');
    });
  });

  describe('with an entry of one definition picked', () => {
    test('empties Meanings again after choosing another', async () => {
      await renderAndPick(chikaEntry);
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      expect(englishMeanings()).toEqual(['']);
    });
  });
});
