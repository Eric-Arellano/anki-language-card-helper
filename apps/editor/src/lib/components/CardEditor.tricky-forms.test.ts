// @vitest-environment jsdom
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { loadedNote } from '#tests/real-notes.ts';
import {
  addToDeck,
  checkTrickyForm,
  choosePartOfSpeech,
  fillDag,
  fillInputs,
  fillShulchan,
  imagesWidget,
  input,
  noteField,
  pickEntry,
  renderConnectedEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { foundInDictionary } from './testing/stub-addon.ts';

const kelevEntry = realEntry('כלב', 'noun');
const OFFER_OF_KALBA = 'Add a card for כַּלְבָּה, “dog (female)”';

const NO_ENGLISH = wholeText(
  "Write the English for שֻׁלְחָנוֹת טוֹבִים. Without the English, Anki won't make the card.",
);

describe('CardEditor', () => {
  describe('the tricky forms', () => {
    test('show nothing for a word without one', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(screen.queryByText(/tricky form/i)).toBeNull();
    });

    test('offer a card, which goes to Anki once its box is checked', async () => {
      const requests = await renderConnectedEditor();
      await fillShulchan();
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
      await renderConnectedEditor();
      await fillShulchan();
      await typeInto(input('Feminine singular, with niqqud'), 'אֵם');
      await typeInto(input('Feminine plural, with niqqud'), 'אִמָּהוֹת');
      expect(
        screen.getByRole('group', { name: "אִמָּהוֹת isn't just אֵם with a plural ending." }),
      ).toBeTruthy();
    });

    test('offer a feminine that sounds different, with the English of its own entry', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
      await pickEntry(kelevEntry);
      const offer = within(
        screen.getByRole('group', { name: 'כַּלְבָּה starts with a different vowel from כֶּלֶב.' }),
      );
      expect(offer.getByRole('checkbox', { name: OFFER_OF_KALBA })).toBeTruthy();
    });

    test('find that English for a word in Anki without a pick', async () => {
      const note = loadedNote('כלב');
      await renderConnectedEditor(
        { lookup: foundInDictionary(kelevEntry) },
        {
          ...note,
          fields: {
            ...note.fields,
            'Part of speech': 'noun',
            'Tricky form 1 prompt': '',
            'Tricky form 1 answer': '',
          },
        },
      );
      expect(await screen.findByRole('checkbox', { name: OFFER_OF_KALBA })).toBeTruthy();
    });

    test('offer an adjective’s feminine whose “o” becomes “u”', async () => {
      await renderConnectedEditor();
      await fillInputs({ word: 'מתוק', wordPointed: 'מָתוֹק', gloss: 'sweet' });
      await choosePartOfSpeech('Adjective');
      await typeInto(input('Feminine singular, with niqqud'), 'מְתוּקָה');
      const why = 'מְתוּקָה is said with “u”, but מָתוֹק is said with “o”.';
      expect(screen.getByRole('group', { name: why })).toBeTruthy();
    });

    test('ask for the English of a checked form that has none', async () => {
      await renderConnectedEditor();
      await fillShulchan('');
      expect(screen.queryByText(NO_ENGLISH)).toBeNull();
      await fireEvent.click(screen.getByRole('checkbox', { name: 'Add a card for שֻׁלְחָנוֹת טוֹבִים' }));
      expect(screen.getByText(NO_ENGLISH)).toBeTruthy();
      await typeInto(noteField('Tricky form 1: English prompt'), 'good tables');
      expect(screen.queryByText(NO_ENGLISH)).toBeNull();
    });

    test('search images for each synonym in a prompt, once there is one', async () => {
      await renderConnectedEditor();
      await fillShulchan('');
      await checkTrickyForm();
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
