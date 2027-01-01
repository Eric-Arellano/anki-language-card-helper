// @vitest-environment jsdom

import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote, loadedNote } from '#tests/real-notes.ts';
import {
  choosePartOfSpeech,
  claudeAnswered,
  editGrammar,
  englishMeanings,
  exampleRows,
  fillInputs,
  input,
  meaningsList,
  noteField,
  pressCmdEnter,
  readingsLookedUp,
  renderConnectedEditor,
  saveBar,
  typeExample,
  typeInto,
} from './testing/editor-page.ts';

const PLURAL = 'Masculine plural, with niqqud';

// The line under an input or textarea, as its marker writes it.
function markerAfter(element: Element | null) {
  return element?.nextElementSibling?.textContent?.replace(/\s+/g, ' ');
}

function marker(label: string) {
  return markerAfter(input(label).closest('label'));
}

function groupMarker(name: string) {
  return markerAfter(screen.getByRole('group', { name }));
}

describe('CardEditor', () => {
  describe('while editing a note', () => {
    test('marks a changed value with what Anki holds, and restores it', async () => {
      await renderConnectedEditor({}, kelevNote());
      await editGrammar();
      await typeInto(input(PLURAL), 'כְּלָבוֹת');

      expect(marker(PLURAL)).toBe('Was “כְּלָבִים” · Restore');
      await fireEvent.click(screen.getByRole('button', { name: `Restore ${PLURAL}` }));
      expect(input(PLURAL).value).toBe('כְּלָבִים');
      expect(marker(PLURAL)).toBeUndefined();
    });

    test('marks a changed note field, and restores it', async () => {
      await renderConnectedEditor({}, kelevNote());
      await typeInto(noteField('Tricky form 1: Hebrew answer, with niqqud'), 'כַּלְבָּה קְטַנָּה');
      expect(markerAfter(noteField('Tricky form 1: Hebrew answer, with niqqud'))).toBe(
        'Was “כַּלְבָּה” · Restore',
      );
      await fireEvent.click(
        screen.getByRole('button', { name: 'Restore Tricky form 1: Hebrew answer, with niqqud' }),
      );
      expect(noteField('Tricky form 1: Hebrew answer, with niqqud').value).toBe('כַּלְבָּה');
    });

    test('lists the fields a save would change', async () => {
      await renderConnectedEditor({}, kelevNote());
      await editGrammar();
      await typeInto(input(PLURAL), 'כְּלָבוֹת');
      expect(await saveBar().findByText('Will change: Other forms')).toBeTruthy();
    });

    test('names each field the review changes as the editor does', async () => {
      await renderConnectedEditor({}, kelevNote());
      await typeInto(noteField('Tricky form 1: Hebrew answer, with niqqud'), 'כַּלְבָּה קְטַנָּה');
      await editGrammar();
      await typeInto(input('Hebrew word, with niqqud'), 'כֶלֶב');
      await pressCmdEnter();
      const terms = saveBar()
        .getAllByRole('term')
        .map((term) => term.textContent);
      expect(terms).toEqual([
        'Word, with niqqud',
        'Tricky form 1: Hebrew answer, with niqqud',
        'Answer to type, with niqqud',
      ]);
    });

    test('marks a changed chip by its label, and restores it', async () => {
      await renderConnectedEditor({}, kelevNote());
      await editGrammar();
      await fireEvent.click(screen.getByRole('radio', { name: 'Feminine' }));

      expect(groupMarker('Gender')).toBe('Was “Masculine” · Restore');
      await fireEvent.click(screen.getByRole('button', { name: 'Restore Gender' }));
      expect(screen.getByRole('radio', { name: 'Masculine', checked: true })).toBeTruthy();
    });

    test('marks a part of speech and a binyan chosen for a note without them as added', async () => {
      await renderConnectedEditor({}, loadedNote('כלב'));
      await choosePartOfSpeech('Verb');
      expect(groupMarker('Part of speech')).toBe('Added');
      const binyan = screen.getByRole('combobox', { name: 'Binyan' });
      await fireEvent.change(binyan, { target: { value: "pi'el" } });
      expect(markerAfter(binyan.closest('label'))).toBe('Added');
    });

    test('marks a changed binyan, and restores it', async () => {
      await renderConnectedEditor({}, loadedNote('ללכת'));
      const binyan = screen.getByRole('combobox', { name: 'Binyan' }) as HTMLSelectElement;
      const held = binyan.value;
      await fireEvent.change(binyan, { target: { value: "pi'el" } });
      expect(markerAfter(binyan.closest('label'))).toBe(`Was “${held}” · Restore`);
      await fireEvent.click(screen.getByRole('button', { name: 'Restore Binyan' }));
      expect(binyan.value).toBe(held);
    });

    test('marks each changed meaning, and restores it', async () => {
      await renderConnectedEditor({}, kelevNote());
      await typeInto(input('English meaning'), 'hound');
      expect(markerAfter(input('English meaning'))).toBe('Was “dog” · Restore');

      await fireEvent.click(screen.getByRole('button', { name: 'Restore English meaning' }));
      expect(input('English meaning').value).toBe('dog');
    });

    test('marks only the meaning added', async () => {
      await renderConnectedEditor({}, kelevNote());
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 2'), 'hound');

      expect(markerAfter(input('English meaning 2'))).toBe('Added');
      expect(markerAfter(input('English meaning'))).toBeUndefined();
    });

    test('marks each side of an example on its own', async () => {
      await renderConnectedEditor({}, loadedNote('אמא'));
      await typeInto(input('Example 1 in English'), 'My mom is making dinner.');

      expect(markerAfter(input('Example 1 in English'))).toBe(
        'Was “My mom is cooking dinner.” · Restore',
      );
      expect(markerAfter(input('Example 1 in Hebrew'))).toBeUndefined();
      await fireEvent.click(screen.getByRole('button', { name: 'Restore Example 1 in English' }));
      expect(input('Example 1 in English').value).toBe('My mom is cooking dinner.');

      const hebrew = input('Example 1 in Hebrew').value;
      await typeInto(input('Example 1 in Hebrew'), 'אמא שלי מכינה.');
      await fireEvent.click(screen.getByRole('button', { name: 'Restore Example 1 in Hebrew' }));
      expect(input('Example 1 in Hebrew').value).toBe(hebrew);
    });

    test('marks both sides of examples written for a note without any as added', async () => {
      await renderConnectedEditor({}, kelevNote());
      await typeExample(1, { hebrew: 'הַכֶּלֶב נוֹבֵחַ', english: 'The dog barks' });
      expect(markerAfter(input('Example 1 in Hebrew'))).toBe('Added');
      expect(markerAfter(input('Example 1 in English'))).toBe('Added');
    });

    describe('once a row Anki holds is removed', () => {
      test('lists that row as removed, leaves the rest unmarked, and restores it at its place', async () => {
        await renderConnectedEditor({}, loadedNote('אמא'));
        const rows = exampleRows();
        await fireEvent.click(screen.getByRole('button', { name: 'Remove example 1' }));

        const examples = noteField('Examples');
        expect(within(examples).getByText(/^Removed:/).textContent).toContain(rows[0]?.english);
        expect(markerAfter(input('Example 1 in English'))).toBeUndefined();
        await fireEvent.click(screen.getByRole('button', { name: 'Restore example 1' }));
        expect(exampleRows()).toEqual(rows);
        expect(within(examples).queryByText(/^Removed:/)).toBeNull();
      });

      test('keeps marking an edited row against the row it began as', async () => {
        await renderConnectedEditor({}, loadedNote('אמא'));
        const rows = exampleRows();
        await fireEvent.click(screen.getByRole('button', { name: 'Remove example 1' }));
        await typeInto(input('Example 1 in English'), 'Edited.');

        expect(markerAfter(input('Example 1 in English'))).toBe(
          `Was “${rows[1]?.english}” · Restore`,
        );
        expect(within(noteField('Examples')).getByText(/^Removed:/).textContent).toContain(
          rows[0]?.english,
        );
      });

      test('does the same for a meaning', async () => {
        await renderConnectedEditor({}, loadedNote('ללכת'));
        const meanings = englishMeanings();
        await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning' }));
        await typeInto(input('English meaning'), 'to occur');

        const removed = meaningsList().getByText(/^Removed:/);
        expect(removed.textContent).toContain(meanings[0]);
        expect(markerAfter(input('English meaning'))).toBe(`Was “${meanings[1]}” · Restore`);
        await fireEvent.click(
          within(removed).getByRole('button', { name: 'Restore English meaning' }),
        );
        expect(englishMeanings()).toEqual([meanings[0], 'to occur', ...meanings.slice(2)]);
      });
    });

    test('marks a removed image by how many there were, and restores it', async () => {
      await renderConnectedEditor({}, kelevNote());
      const images = screen.getByRole('group', { name: 'Images' });
      await fireEvent.click(within(images).getByRole('button', { name: 'Remove image 1' }));

      expect(groupMarker('Images')).toBe('Cleared. Was 1 image · Restore');
      await fireEvent.click(screen.getByRole('button', { name: 'Restore Images' }));
      expect(within(images).getByRole('img', { name: 'Attachment 1' })).toBeTruthy();
    });

    test('marks a removed prompt image, and restores it', async () => {
      await renderConnectedEditor({}, kelevNote());
      const images = screen.getByRole('group', {
        name: 'Images for Tricky form 1: English prompt',
      });
      await fireEvent.click(within(images).getByRole('button', { name: 'Remove image 1' }));

      expect(groupMarker('Images for Tricky form 1: English prompt')).toBe(
        'Cleared. Was 1 image · Restore',
      );
      await fireEvent.click(
        screen.getByRole('button', { name: 'Restore Images for Tricky form 1: English prompt' }),
      );
      expect(within(images).getByRole('img', { name: 'Attachment 1' })).toBeTruthy();
    });

    test('marks removed audio, and restores it', async () => {
      await renderConnectedEditor({}, kelevNote());
      await fireEvent.click(screen.getByRole('button', { name: 'Remove audio' }));
      expect(groupMarker('Audio')).toBe('Cleared. Was 1 recording · Restore');
      await fireEvent.click(screen.getByRole('button', { name: 'Restore Audio' }));
      expect(screen.getByRole('button', { name: 'Remove audio' })).toBeTruthy();
    });

    describe('after a save', () => {
      test('clears the markers', async () => {
        await renderConnectedEditor({ notes: [kelevNote()] }, kelevNote());
        await editGrammar();
        await typeInto(input(PLURAL), 'כְּלָבוֹת');
        await readingsLookedUp();
        await fireEvent.click(screen.getByRole('button', { name: 'Check and save' }));
        await claudeAnswered();
        await fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
        await screen.findByText('Saved to Anki.');

        expect(input(PLURAL).value).toBe('כְּלָבוֹת');
        expect(marker(PLURAL)).toBeUndefined();
      });
    });
  });

  describe('for a new word', () => {
    test('marks nothing', async () => {
      await renderConnectedEditor();
      await fillInputs({ word: 'דג', wordPointed: 'דָּג', gloss: 'fish' });
      expect(marker('Hebrew word, with niqqud')).toBeUndefined();
      expect(screen.queryByText('Added')).toBeNull();
    });
  });
});
