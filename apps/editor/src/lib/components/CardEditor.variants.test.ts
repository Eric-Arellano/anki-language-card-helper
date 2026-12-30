// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, VARIANTS_HELP } from '#lib/field-help.ts';
import {
  addVariant,
  choosePartOfSpeech,
  fillDag,
  imagesWidget,
  noteField,
  renderConnectedEditor,
  typeInto,
  wholeText,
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
        name: /^\+ (Add a card for a tricky form|Another variant)$/,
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

      expect(variantButton()?.textContent?.trim()).toBe('+ Add a card for a tricky form');
      await fireEvent.click(variantButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(1));
      expect(within(variantsSection() as HTMLElement).getByText(VARIANTS_HELP)).toBeTruthy();
      expect(prompt(2)).toBeNull();

      expect(variantButton()?.textContent?.trim()).toBe('+ Another variant');
      await fireEvent.click(variantButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(2));
      expect(variantButton()).toBeNull();
    });

    test('explain with examples for the part of speech', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Verb');
      await addVariant();
      const example = FIELD_HELP.variant1Answer.verb.example ?? '';
      expect(screen.getByText(wholeText(example)).closest('details')).toBeTruthy();
    });

    test('search images for each synonym in a prompt, once there is one', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      await addVariant();
      const images = imagesWidget('Images for Variant 1: English prompt');
      expect(images.getByText('the English').title).toBe('Type the prompt first');
      await typeInto(noteField('Variant 1: English prompt'), 'good sisters &amp; aunts, nurses');
      expect(
        images
          .getAllByRole('link')
          .map((link) => [link.textContent?.trim(), link.getAttribute('href')]),
      ).toEqual([
        ['sisters & aunts', 'https://www.google.com/search?udm=2&q=sisters%20%26%20aunts'],
        ['nurses', 'https://www.google.com/search?udm=2&q=nurses'],
      ]);
    });
  });
});
