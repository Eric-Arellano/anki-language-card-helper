// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote, loadedNote } from '#tests/real-notes.ts';
import {
  choosePartOfSpeech,
  choosePreposition,
  chosenPreposition,
  editGrammar,
  input,
  noteField,
  renderConnectedEditor,
  trackShownFiles,
  wholeText,
  wordInput,
} from './testing/editor-page.ts';

// As the fixture holds it, without a part of speech.
const kelev = loadedNote('כלב');

// Its value sits in a `<bdi>` of its own.
function unofferedText(value: string, instead = "which isn't one of these. Choose one.") {
  const text = `Anki has “${value}” here, ${instead}`;
  return (_: string, element: Element | null) =>
    element?.tagName === 'P' && element.textContent?.trim() === text;
}

describe('CardEditor', () => {
  describe('with a note loaded', () => {
    test('fills the inputs and fields from it', async () => {
      await renderConnectedEditor({}, kelevNote());
      expect(wordInput().value).toBe('כלב');
      expect(input('English meaning').value).toBe('dog');
      await editGrammar();
      expect(input('Hebrew word, with niqqud').value).toBe('כֶּלֶב');
      expect((screen.getByRole('radio', { name: 'Masculine' }) as HTMLInputElement).checked).toBe(
        true,
      );
      expect(noteField('Tricky form 1: English prompt').value).toBe('female dog');
    });

    test('shows its stored images and recording, as Anki gives them', async () => {
      const shownFile = trackShownFiles();
      await renderConnectedEditor({}, kelevNote());
      await waitFor(async () =>
        expect(
          await Promise.all(
            [...screen.getAllByRole('img'), document.querySelector('audio')].map(shownFile),
          ),
        ).toEqual([
          { name: 'white-puppy.jpg', type: 'image/jpeg' },
          { name: 'dog-on-a-beach.jpg', type: 'image/jpeg' },
          { name: 'pronunciation_he_כלב.mp3', type: 'audio/mpeg' },
        ]),
      );
    });

    test('says which note it edits', async () => {
      await renderConnectedEditor({}, kelev);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Editing כֶּלֶב');
      expect(screen.getByRole('button', { name: 'Start a new word' })).toBeTruthy();
      expect(document.title).toBe('Editing כֶּלֶב · Hebrew card helper');
      expect(screen.getByRole('heading', { level: 1 }).nextElementSibling?.textContent).toBe('dog');
    });

    test('leaves the focus where it was', async () => {
      await renderConnectedEditor({}, kelev);
      expect(document.activeElement).not.toBe(wordInput());
    });
  });

  describe('with a verb’s meanings', () => {
    const verb = kelevNote({
      'Part of speech': 'verb',
      Meanings:
        '1. to keep <span class="prep"><bdi lang="he">אֶת</bdi></span>' +
        '<br>2. to go<span class="no-prep"></span><br>3. to wait',
    });

    test('chooses each one’s preposition, or None, and leaves one with neither unchosen', async () => {
      await renderConnectedEditor({}, verb);
      expect([
        chosenPreposition('to keep'),
        chosenPreposition('to go'),
        chosenPreposition('to wait'),
      ]).toEqual(['אֶת', 'None', undefined]);
      expect(screen.getByText(wholeText('Still needed: binyan'))).toBeTruthy();
    });

    test('marks a changed preposition with what the note held', async () => {
      await renderConnectedEditor({}, verb);
      await choosePreposition('to keep', 'עַל');
      await fireEvent.click(
        screen.getByRole('button', { name: 'Restore Preposition for to keep' }),
      );
      expect(chosenPreposition('to keep')).toBe('אֶת');
    });
  });

  describe('with a value no chip offers', () => {
    test('names it under the part of speech until one is chosen', async () => {
      await renderConnectedEditor({}, kelevNote({ 'Part of speech': 'Noun' }));
      expect(screen.getByText(unofferedText('Noun'))).toBeTruthy();
      await choosePartOfSpeech('Noun');
      expect(screen.queryByText(unofferedText('Noun'))).toBeNull();
    });

    test('names it under the gender', async () => {
      await renderConnectedEditor({}, kelevNote({ 'Part of speech': 'noun', Gender: 'n' }));
      const gender = screen.getByRole('group', { name: 'Gender' });
      expect(within(gender).getByText(unofferedText('n'))).toBeTruthy();
    });

    test('names it under the binyan until one is chosen', async () => {
      await renderConnectedEditor({}, kelevNote({ 'Part of speech': 'verb', Binyan: 'nitpael' }));
      const binyan = screen.getByRole('combobox', { name: 'Binyan' });
      const names = unofferedText(
        'nitpael',
        "which isn't in the Binyan list. Choose a binyan from the list.",
      );
      expect(binyan.getAttribute('aria-describedby')).toBe(screen.getByText(names).id);
      await fireEvent.change(binyan, { target: { value: "hitpa'el" } });
      expect(screen.queryByText(names)).toBeNull();
    });
  });
});
