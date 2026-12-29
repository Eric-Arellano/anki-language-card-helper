// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP } from '#lib/field-help.ts';
import {
  addComment,
  addToDeck,
  addVariant,
  chooseNoun,
  choosePartOfSpeech,
  choosePreposition,
  exampleRows,
  fillDag,
  fillInputs,
  fillVerb,
  imagesWidget,
  input,
  noteField,
  renderConnectedEditor,
  renderEditor,
  typeExample,
  typeInto,
} from './testing/editor-page.ts';
import { ankiIsSetUp, deckWasRenamed, stubAddon } from './testing/stub-addon.ts';

function imageSearches() {
  return imagesWidget()
    .getAllByRole('link')
    .map((link) => [link.textContent?.trim(), link.getAttribute('href')]);
}

describe('CardEditor', () => {
  describe('two meanings', () => {
    test('send numbered meanings, and each has its own image search', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 2'), 'Pisces');

      expect(imageSearches()).toEqual([
        ['fish', 'https://www.google.com/search?udm=2&q=fish'],
        ['Pisces', 'https://www.google.com/search?udm=2&q=Pisces'],
        ['דג', `https://www.google.com/search?udm=2&q=${encodeURIComponent('דג')}`],
      ]);
      expect(await addToDeck(requests)).toMatchObject({
        fields: { Meanings: '1. fish<br>2. Pisces' },
      });
    });

    describe('after removing the first', () => {
      test('keep the second', async () => {
        await renderConnectedEditor();
        await fillDag();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'Pisces');
        await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning' }));
        expect(input('English meaning').value).toBe('Pisces');
        expect(screen.queryByLabelText('English meaning 2')).toBeNull();
      });
    });

    describe('when only one is left', () => {
      test('clear it rather than remove it, once there is something to clear', async () => {
        await renderConnectedEditor();
        function clear() {
          return screen.getByRole('button', { name: 'Clear English meaning' }) as HTMLButtonElement;
        }
        expect(clear().disabled).toBe(true);
        await typeInto(input('English meaning'), 'fish');
        await fireEvent.click(clear());
        expect(input('English meaning').value).toBe('');
        expect(clear().disabled).toBe(true);
      });
    });

    describe('after removing the second', () => {
      test('send the first alone', async () => {
        await renderConnectedEditor();
        await fillDag();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'Pisces');
        await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning 2' }));
        expect(screen.queryByLabelText('English meaning 2')).toBeNull();
        expect(imageSearches().map(([label]) => label)).toEqual(['fish', 'דג']);
      });
    });
  });

  describe('the note fields', () => {
    describe('before the part of speech is chosen', () => {
      test('are not shown', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'דג', pointed: 'דָּג', gloss: 'fish' });
        expect(screen.queryByLabelText('Reading hint', { selector: 'textarea' })).toBeNull();
      });
    });

    describe('once the part of speech is chosen', () => {
      test('are shown, even while another input is blank', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Other');
        expect(noteField('Reading hint')).toBeTruthy();
      });
    });

    test('explain when to fill a field, outside the field', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      const readingHint = noteField('Reading hint');
      expect(readingHint.placeholder).toBe('');
      expect(
        document.getElementById(readingHint.getAttribute('aria-describedby') ?? '')?.textContent,
      ).toBe(FIELD_HELP.readingHint.other.summary);
    });

    test('fold the examples under the summary', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      const fold = screen.getByText(/ספר could be/).closest('details');
      expect(fold?.open).toBe(false);
      expect(fold?.querySelector('summary')?.textContent).toBe('For example');
    });

    describe('for the comments', () => {
      test('fold nothing, since a button already hid them', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Other');
        await addComment();
        const help = document.getElementById(
          noteField('Comments').getAttribute('aria-describedby') ?? '',
        );
        expect(help?.textContent).toContain('homophone with קרה (to happen)');
        expect(help?.parentElement?.querySelector('details')).toBeNull();
      });
    });

    test('send an edit under its name in Anki', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await typeInto(noteField('Reading hint'), 'הדג גדול');

      expect(await addToDeck(requests)).toMatchObject({
        fields: { 'Reading hint': 'הדג גדול' },
      });
    });

    test('send each new line as a line break', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await addComment();
      await typeInto(noteField('Comments'), 'first\nsecond');

      expect(await addToDeck(requests)).toMatchObject({
        fields: { Comments: 'first<br>second' },
      });
    });

    describe('for the examples', () => {
      test('warn of a row that uses no form of the word, until it does', async () => {
        await renderConnectedEditor();
        await fillDag();
        await typeExample(1, { hebrew: 'הדג שוחה.', english: 'The fish swims.' });
        await fireEvent.click(screen.getByRole('button', { name: '+ Another example' }));
        await typeExample(2, { hebrew: 'החתול ישן.', english: 'The cat sleeps.' });
        expect(screen.getByText(/any form of/).textContent?.trim()).toBe(
          "This example doesn't use any form of דג.",
        );
        expect(input('Example 2 in Hebrew').getAttribute('aria-describedby')).toBe(
          screen.getByText(/any form of/).id,
        );
        expect(input('Example 1 in Hebrew').getAttribute('aria-describedby')).toBeNull();

        await typeInto(input('Example 2 in Hebrew'), 'הדג ישן.');
        expect(screen.queryByText(/any form of/)).toBeNull();
      });

      test('remove the row whose × is clicked, even the first', async () => {
        await renderConnectedEditor();
        await fillDag();
        for (const row of [1, 2, 3]) {
          if (row > 1) {
            await fireEvent.click(screen.getByRole('button', { name: '+ Another example' }));
          }
          await typeExample(row, { hebrew: `דג ${row}.`, english: `Fish ${row}.` });
        }
        await fireEvent.click(screen.getByRole('button', { name: 'Remove example 2' }));
        await fireEvent.click(screen.getByRole('button', { name: 'Remove example 1' }));
        expect(exampleRows()).toEqual([{ hebrew: 'דג 3.', english: 'Fish 3.' }]);
      });

      test('clear the last row rather than remove it', async () => {
        await renderConnectedEditor();
        await fillDag();
        function clear() {
          return screen.getByRole('button', { name: 'Clear example 1' }) as HTMLButtonElement;
        }
        expect(clear().disabled).toBe(true);
        await typeExample(1, { hebrew: 'דג.', english: '' });
        await fireEvent.click(clear());
        expect(exampleRows()).toEqual([{ hebrew: '', english: '' }]);
        expect(clear().disabled).toBe(true);
      });
    });
  });

  describe('for a new word', () => {
    test('says so', async () => {
      await renderConnectedEditor();
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('New word');
      expect(document.title).toBe('New word · Hebrew card helper');
    });

    test('focuses the word', async () => {
      await renderConnectedEditor();
      expect(document.activeElement).toBe(input('Hebrew word, without niqqud'));
    });
  });

  describe("when Anki's setup has a problem", () => {
    test('says it until Check again finds it fixed', async () => {
      let setup = deckWasRenamed;
      stubAddon({ setup: () => setup });
      renderEditor();
      expect((await screen.findByRole('alert')).textContent).toMatch(/^Anki has no deck named/);

      setup = ankiIsSetUp;
      await fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    });

    test('says so when the check itself fails', async () => {
      stubAddon({ setup: () => Response.json({ details: 'Anki failed' }, { status: 500 }) });
      renderEditor();
      expect((await screen.findByRole('alert')).textContent).not.toBe('');
      expect(screen.getByRole('button', { name: 'Check again' })).toBeTruthy();
    });
  });

  describe('the sections', () => {
    function sectionHeadings() {
      return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    }

    test('wait for a part of speech before the note fields', async () => {
      await renderConnectedEditor();
      expect(sectionHeadings()).toEqual(['Word', 'Meanings', 'Grammar', 'Media']);
    });

    test('come in workflow order', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(sectionHeadings()).toEqual([
        'Word',
        'Meanings',
        'Grammar',
        'Media',
        'Hints and examples',
      ]);
      await addVariant();
      await addComment();
      expect(sectionHeadings().slice(4)).toEqual([
        'Hints and examples',
        'Unusual variants',
        'Comments',
      ]);
    });

    test('put the grammar fields with the forms', async () => {
      await renderConnectedEditor();
      await fillDag();
      const grammar = screen.getByRole('region', { name: 'Grammar' });
      expect(within(grammar).getByLabelText('Other forms')).toBeTruthy();
    });
  });

  describe('the fields shown', () => {
    function shownFieldIds() {
      return [...document.querySelectorAll('textarea')].map((textarea) => textarea.id);
    }

    test('leave out the inputs and the media', async () => {
      await renderConnectedEditor();
      await fillDag();
      for (const field of ['word', 'wordPointed', 'meanings', 'images', 'audio']) {
        expect(shownFieldIds()).not.toContain(`field-${field}`);
      }
    });

    test('follow the part of speech', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(shownFieldIds()).toContain('field-forms');
      await choosePartOfSpeech('Verb');
      expect(shownFieldIds()).not.toContain('field-forms');
      expect(shownFieldIds()).toContain('field-readingHint');
    });

    describe('when a field is hidden after being edited', () => {
      test('sends what composition gives it instead', async () => {
        const requests = await renderConnectedEditor();
        await fillDag();
        await typeInto(noteField('Other forms'), 'feminine: דָּגָה');
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'דָּגִים');

        expect(await addToDeck(requests)).toMatchObject({ fields: { Forms: 'plural: דָּגִים' } });
      });

      test('sends it blank when composition gives it nothing', async () => {
        const requests = await renderConnectedEditor();
        await fillDag();
        await typeInto(noteField('Other forms'), 'feminine: דָּגָה');
        await fillVerb("pa'al", 'דוג', 'דג');
        await choosePreposition('fish', 'None');

        expect(await addToDeck(requests)).toMatchObject({ fields: { Forms: '' } });
      });
    });
  });

  describe('the lookup links', () => {
    test('sit beside what they feed', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, without niqqud'), 'דג');
      const grammar = screen.getByRole('region', { name: 'Grammar' });
      expect(within(grammar).getByRole('link', { name: 'Pealim' }).getAttribute('href')).toBe(
        `https://www.pealim.com/search/?q=${encodeURIComponent('דג')}`,
      );
      const audio = screen.getByRole('group', { name: 'Audio' });
      expect(within(audio).getByRole('link', { name: 'Forvo' }).getAttribute('href')).toBe(
        `https://forvo.com/word/${encodeURIComponent('דג')}/#he`,
      );
    });
  });

  describe('a link that needs an input still blank', () => {
    test('is disabled and says which input to fill', async () => {
      await renderConnectedEditor();
      const grammar = screen.getByRole('region', { name: 'Grammar' });
      expect(within(grammar).getByText('Pealim').title).toBe(
        'Type the Hebrew word without niqqud first',
      );
      expect(imagesWidget().getByText('the Hebrew').title).toBe(
        'Type the Hebrew word without niqqud first',
      );
      await typeInto(input('Hebrew word, without niqqud'), 'דג');
      expect(imagesWidget().getByRole('link', { name: 'דג' })).toBeTruthy();
      expect(imagesWidget().getByText('the English').title).toBe('Type the meaning first');
    });
  });
});
