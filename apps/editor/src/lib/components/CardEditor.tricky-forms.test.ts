// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addToDeck,
  checkTrickyForm,
  fillDag,
  fillShulchan,
  imagesWidget,
  input,
  noteField,
  pressCmdEnter,
  renderConnectedEditor,
  saveBar,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { saveRequests } from './testing/requests-made.ts';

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
        offer.getByRole('checkbox', { name: 'Study a card for שֻׁלְחָנוֹת טוֹבִים, “good tables”' }),
      );
      expect(noteField('Tricky form 1: English prompt').value).toBe('good tables');
      expect(await addToDeck(requests)).toMatchObject({
        fields: {
          'Tricky form 1 prompt': 'good tables',
          'Tricky form 1 answer': 'שֻׁלְחָנוֹת טוֹבִים',
        },
      });
    });

    test('fill the card from the meaning as it is when the box is checked', async () => {
      await renderConnectedEditor();
      await fillShulchan('table (piece of furniture)');
      await typeInto(input('English meaning'), 'table');
      await checkTrickyForm();
      expect(noteField('Tricky form 1: English prompt').value).toBe('good tables');
    });

    test('turn off the card of a form in Anki once its box is unchecked', async () => {
      const kelev = kelevNote();
      const requests = await renderConnectedEditor({ notes: [kelev] }, kelev, { kind: 'noKey' });
      await fireEvent.click(
        await screen.findByRole('checkbox', { name: 'Study a card for כַּלְבָּה, “female dog”' }),
      );
      expect(screen.queryByLabelText(/^Tricky form 1: English prompt/)).toBeNull();
      expect(saveBar().getByText('Will change: Tricky form 1 card')).toBeTruthy();
      // The save bar's own choice stays closed, since nothing in it changed.
      expect(saveBar().queryByRole('checkbox')).toBeNull();
      await pressCmdEnter();
      expect(saveBar().getByText('Saving will turn off the Tricky form 1 card.')).toBeTruthy();
      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests).map(({ body }) => body)).toEqual([
        {
          fields: {},
          mod: kelev.mod,
          cardTypesToSuspend: ['Tricky form 1'],
          cardTypesToUnsuspend: [],
          otherNotes: [],
        },
      ]);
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

    test('ask for the English of a checked form that has none', async () => {
      await renderConnectedEditor();
      await fillShulchan('');
      expect(screen.queryByText(NO_ENGLISH)).toBeNull();
      await fireEvent.click(
        screen.getByRole('checkbox', { name: 'Study a card for שֻׁלְחָנוֹת טוֹבִים' }),
      );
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
