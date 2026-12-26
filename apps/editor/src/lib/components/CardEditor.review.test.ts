// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addVariant,
  CARDS_FOR_DAG,
  fillDag,
  input,
  noteField,
  pressCmdEnter,
  renderWithoutKey,
  saveBar,
  skipImage,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { addRequests } from './testing/stub-addon.ts';

async function fillVariant1(prompt: string, answer: string) {
  await addVariant();
  await typeInto(noteField('Variant 1: English prompt'), prompt);
  await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), answer);
}

function changedFields(): string[] {
  return [...document.querySelectorAll('dt')].map(
    (term) => term.parentElement?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
  );
}

describe('CardEditor', () => {
  describe('reviewing a new word', () => {
    test('names the cards adding it makes', async () => {
      await renderWithoutKey();
      await fillDag();
      await skipImage();
      await pressCmdEnter();
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
    });

    test("names a variant's card once its prompt and answer are filled", async () => {
      await renderWithoutKey();
      await fillDag();
      await skipImage();
      await fillVariant1('fish (plural)', 'דָּגִים');
      await pressCmdEnter();
      expect(
        screen.getByText(
          wholeText(
            'Adding דג will make four cards: Reading, Production, Listening, and Variant 1.',
          ),
        ),
      ).toBeTruthy();
    });
  });

  describe('reviewing an edit', () => {
    test('shows a row per side of each change: Added, Removed, or Before and After', async () => {
      await renderWithoutKey(kelevNote());
      await typeInto(input('English meaning'), 'hound');
      const images = screen.getByRole('group', { name: 'Images' });
      await fireEvent.click(within(images).getByRole('button', { name: 'Remove image 1' }));
      await skipImage();
      await typeInto(noteField('Notes'), 'Barks.');
      await pressCmdEnter();
      expect(changedFields()).toEqual([
        'Meanings Before: dog After: hound',
        'Images Removed: Image: dog-on-a-beach.jpg',
        'Notes Added: Barks.',
      ]);
    });

    test('names a card that saving adds', async () => {
      const kelev = kelevNote({ 'Variant 1 prompt': '', 'Variant 1 answer': '' });
      await renderWithoutKey(kelev);
      await fillVariant1('female dog', 'כַּלְבָּה');
      await pressCmdEnter();
      expect(screen.getByText('Saving will also make one card: Variant 1.')).toBeTruthy();
    });

    test('names no card when saving adds none', async () => {
      await renderWithoutKey(kelevNote());
      await typeInto(input('English meaning'), 'hound');
      await pressCmdEnter();
      expect(screen.queryByText(/^Saving will also make/)).toBeNull();
    });
  });

  describe('after adding', () => {
    function button(name: string) {
      return saveBar().getByRole('button', { name });
    }

    test('leads with Next word until the word changes', async () => {
      const requests = await renderWithoutKey();
      await fillDag();
      await skipImage();
      await pressCmdEnter();
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
      expect(button('Next word').className).toContain('button-primary');
      expect(button('Save').className).not.toContain('button-primary');

      await typeInto(input('English meaning'), 'fishes');
      expect(button('Save').className).toContain('button-primary');
      expect(button('Next word').className).not.toContain('button-primary');
    });
  });
});
