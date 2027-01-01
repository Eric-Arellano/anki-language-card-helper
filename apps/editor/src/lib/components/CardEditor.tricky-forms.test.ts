// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, TRICKY_FORMS_HELP } from '#lib/field-help.ts';
import {
  addTrickyForm,
  choosePartOfSpeech,
  fillDag,
  imagesWidget,
  noteField,
  renderConnectedEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';

describe('CardEditor', () => {
  describe('the tricky forms', () => {
    function prompt(number: 1 | 2) {
      return screen.queryByLabelText(`Tricky form ${number}: English prompt`, {
        selector: 'textarea',
      }) as HTMLTextAreaElement | null;
    }

    function trickyFormButton() {
      return screen.queryByRole('button', {
        name: /^\+ Add a card for (a|another) tricky form$/,
      });
    }

    function trickyFormsRow() {
      return screen.queryByRole('group', { name: 'Tricky forms' });
    }

    test('wait behind a button each, which shows one and moves to it', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(trickyFormsRow()).toBeNull();
      expect(prompt(1)).toBeNull();

      expect(trickyFormButton()?.textContent?.trim()).toBe('+ Add a card for a tricky form');
      await fireEvent.click(trickyFormButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(1));
      expect(within(trickyFormsRow() as HTMLElement).getByText(TRICKY_FORMS_HELP)).toBeTruthy();
      expect(prompt(2)).toBeNull();

      expect(trickyFormButton()?.textContent?.trim()).toBe('+ Add a card for another tricky form');
      await fireEvent.click(trickyFormButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(2));
      expect(trickyFormButton()).toBeNull();
    });

    test('explain with examples for the part of speech', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Verb');
      await addTrickyForm();
      const example = FIELD_HELP.trickyForm1Answer.verb.example ?? '';
      expect(screen.getByText(wholeText(example)).closest('details')).toBeTruthy();
    });

    test('search images for each synonym in a prompt, once there is one', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      await addTrickyForm();
      const images = imagesWidget('Images for Tricky form 1: English prompt');
      expect(images.getByText('the English').title).toBe('Type the prompt first');
      await typeInto(
        noteField('Tricky form 1: English prompt'),
        'good sisters &amp; aunts, nurses',
      );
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
