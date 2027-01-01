// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, TRICKY_FORMS_HELP } from '#lib/field-help.ts';
import {
  addToDeck,
  addTrickyForm,
  chooseNoun,
  choosePartOfSpeech,
  fillDag,
  fillInputs,
  imagesWidget,
  input,
  noteField,
  renderConnectedEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';

const NO_ENGLISH = wholeText(
  "Write the English for שֻׁלְחָנוֹת טוֹבִים. Without the English, Anki won't make the card.",
);

describe('CardEditor', () => {
  describe('the tricky forms', () => {
    function section() {
      return screen.queryByRole('region', { name: 'Tricky forms' });
    }

    async function fillShulchan(gloss = 'table') {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'שולחן', wordPointed: 'שֻׁלְחָן', gloss });
      await chooseNoun('Masculine');
      await typeInto(input('Masculine plural, with niqqud'), 'שֻׁלְחָנוֹת');
      return requests;
    }

    test('offer a card, which goes to Anki once its box is checked', async () => {
      const requests = await fillShulchan();
      const why = 'שֻׁלְחָנוֹת ends in ־ות, like most feminine plurals, but the word is masculine.';
      const offer = within(screen.getByRole('group', { name: why }));
      await fireEvent.click(
        offer.getByRole('checkbox', { name: 'Add a card for שֻׁלְחָנוֹת טוֹבִים, “good tables”' }),
      );
      expect(noteField('Tricky form 1: English prompt').value).toBe('good tables');
      expect(await addToDeck(requests)).toMatchObject({
        fields: {
          'Tricky form 1 prompt': 'good tables',
          'Tricky form 1 answer': 'שֻׁלְחָנוֹת טוֹבִים',
        },
      });
    });

    test('name the feminine whose plural they offer', async () => {
      await fillShulchan();
      await typeInto(input('Feminine singular, with niqqud'), 'אֵם');
      await typeInto(input('Feminine plural, with niqqud'), 'אִמָּהוֹת');
      expect(
        screen.getByRole('group', { name: "אִמָּהוֹת isn't just אֵם with a plural ending." }),
      ).toBeTruthy();
    });

    test('ask for the English of a checked form that has none', async () => {
      await fillShulchan('');
      expect(screen.queryByText(NO_ENGLISH)).toBeNull();
      await fireEvent.click(screen.getByRole('checkbox', { name: 'Add a card for שֻׁלְחָנוֹת טוֹבִים' }));
      expect(screen.getByText(NO_ENGLISH)).toBeTruthy();
      await typeInto(noteField('Tricky form 1: English prompt'), 'good tables');
      expect(screen.queryByText(NO_ENGLISH)).toBeNull();
    });

    test('open blank from a button, which moves to the first field', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(section()).toBeNull();
      await addTrickyForm();
      expect(document.activeElement).toBe(noteField('Tricky form 1: English prompt'));
      expect(within(section() as HTMLElement).getByText(TRICKY_FORMS_HELP)).toBeTruthy();

      await fireEvent.click(
        screen.getByRole('button', { name: '+ Add a card for another tricky form' }),
      );
      expect(document.activeElement).toBe(noteField('Tricky form 2: English prompt'));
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
