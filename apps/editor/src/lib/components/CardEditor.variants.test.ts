// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, GROUP_HELP } from '#lib/field-help.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addVariant,
  chooseNoun,
  choosePartOfSpeech,
  fillDag,
  fillInputs,
  input,
  noteField,
  renderConnectedEditor,
  typeInto,
} from './testing/editor-page.ts';

describe('CardEditor', () => {
  describe('the variants', () => {
    function prompt(variant: 1 | 2) {
      return screen.queryByLabelText(`Variant ${variant}: English prompt`, {
        selector: 'textarea',
      }) as HTMLTextAreaElement | null;
    }

    function variantButton() {
      return screen.queryByRole('button', {
        name: /^\+ (Add a card for an unusual form|Another variant)$/,
      });
    }

    function variantsSection() {
      return screen.queryByRole('region', { name: 'Unusual variants' });
    }

    test('wait behind a button each, which shows one and moves to it', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(variantsSection()).toBeNull();
      expect(prompt(1)).toBeNull();

      expect(variantButton()?.textContent?.trim()).toBe('+ Add a card for an unusual form');
      await fireEvent.click(variantButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(1));
      expect(
        within(variantsSection() as HTMLElement).getByText(GROUP_HELP['Unusual variants'] ?? ''),
      ).toBeTruthy();
      expect(prompt(2)).toBeNull();

      expect(variantButton()?.textContent?.trim()).toBe('+ Another variant');
      await fireEvent.click(variantButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(2));
      expect(variantButton()).toBeNull();
    });

    describe('for a note that has one', () => {
      test('shows the first, and offers the second', async () => {
        await renderConnectedEditor({}, kelevNote());
        expect(prompt(1)?.value).toBe('female dog');
        expect(prompt(2)).toBeNull();
        expect(variantButton()?.textContent?.trim()).toBe('+ Another variant');
      });

      test('shows the second, and the first before it', async () => {
        await renderConnectedEditor(
          {},
          kelevNote({
            'Variant 1 prompt': '',
            'Variant 1 answer': '',
            'Variant 2 prompt': 'dogs',
            'Variant 2 answer': 'כְּלָבִים',
          }),
        );
        expect(prompt(1)?.value).toBe('');
        expect(prompt(2)?.value).toBe('dogs');
        expect(variantButton()).toBeNull();
      });
    });

    describe('for a note without one', () => {
      test('shows neither', async () => {
        await renderConnectedEditor(
          {},
          kelevNote({ 'Variant 1 prompt': '', 'Variant 1 answer': '' }),
        );
        expect(prompt(1)).toBeNull();
        expect(variantButton()?.textContent?.trim()).toBe('+ Add a card for an unusual form');
      });
    });

    describe('once the plural hint fills one', () => {
      test('shows it, and keeps it when it is emptied again', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'שולחן', pointed: 'שֻׁלְחָן', gloss: 'table' });
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'שֻׁלְחָנוֹת');
        const hint = screen.getByRole('region', { name: 'Irregular plural' });
        await fireEvent.click(within(hint).getByRole('button', { name: /as Variant 1/ }));
        expect(prompt(1)?.value).toBe('good tables');
        expect(prompt(2)).toBeNull();

        await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), '');
        await typeInto(noteField('Variant 1: English prompt'), '');
        expect(prompt(1)).not.toBeNull();
      });
    });

    test('explain with examples for the part of speech', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Verb');
      await addVariant();
      const answer = noteField('Variant 1: Hebrew answer, with niqqud');
      expect(
        document.getElementById(answer.getAttribute('aria-describedby') ?? '')?.textContent,
      ).toBe(FIELD_HELP.variant1Answer.verb.summary);
    });

    test('search images for a prompt, once there is one', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      await addVariant();
      const promptInput = noteField('Variant 1: English prompt');
      const promptField = promptInput.closest('[data-image-field]') as HTMLElement;
      const promptImages = within(promptField).getByRole('group', {
        name: 'Images for Variant 1: English prompt',
      });
      expect(within(promptImages).getByText('the English').title).toBe('Type the prompt first');
      await typeInto(promptInput, 'good tables');
      expect(within(promptImages).getByRole('link', { name: 'tables' }).getAttribute('href')).toBe(
        'https://www.google.com/search?udm=2&q=tables',
      );
    });

    test('search images for each synonym in a prompt', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      await addVariant();
      const promptInput = noteField('Variant 1: English prompt');
      await typeInto(promptInput, 'sisters, nurses');
      const promptField = promptInput.closest('[data-image-field]') as HTMLElement;
      expect(
        within(promptField)
          .getAllByRole('link')
          .map((link) => link.textContent?.trim()),
      ).toEqual(['sisters', 'nurses']);
    });
  });
});
