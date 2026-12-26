// @vitest-environment jsdom

import { fireEvent, screen, within } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { NoteCheck } from '#lib/ai/check.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  choosePartOfSpeech,
  choosePreposition,
  input,
  noteField,
  renderConnectedEditor,
  saveBar,
  typeInto,
} from './testing/editor-page.ts';

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
});

async function clickName(name: string) {
  await fireEvent.click(saveBar().getByRole('link', { name }));
}

function fileInputIn(group: string) {
  return within(screen.getByRole('group', { name: group })).getByLabelText(/^Choose file/);
}

describe('CardEditor', () => {
  describe('a name in Still needed', () => {
    test('links to its input', async () => {
      await renderConnectedEditor();
      await typeInto(input('English meaning'), 'fish');
      expect(saveBar().getByRole('link', { name: 'part of speech' }).getAttribute('href')).toBe(
        '#field-partOfSpeech',
      );
    });

    describe('when clicked', () => {
      test('moves to the input, in the middle of the window', async () => {
        const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
        await renderConnectedEditor();
        await typeInto(input('English meaning'), 'fish');

        await clickName('Hebrew word without niqqud');
        expect(document.activeElement).toBe(input('Hebrew word, without niqqud'));
        expect(scroll).toHaveBeenCalledWith({ block: 'center' });

        await clickName('Hebrew word with niqqud');
        expect(document.activeElement).toBe(input('Hebrew word, with niqqud'));
      });

      test('moves to the first chip of a choice not made', async () => {
        await renderConnectedEditor();
        await typeInto(input('English meaning'), 'fish');
        await clickName('part of speech');
        expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Noun' }));

        await choosePartOfSpeech('Noun');
        await clickName('gender');
        expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Masculine' }));
      });

      test('moves to the first meaning, or the first meaning without a preposition', async () => {
        await renderConnectedEditor();
        await typeInto(input('Hebrew word, without niqqud'), 'ללכת');
        await choosePartOfSpeech('Verb');
        await clickName('English meaning');
        expect(document.activeElement).toBe(input('English meaning'));

        await typeInto(input('English meaning'), 'to go');
        await choosePreposition('to go', 'None');
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'to walk');
        await clickName('preposition');
        expect(document.activeElement).toBe(
          screen.getByRole('combobox', { name: 'Preposition for to walk' }),
        );
      });

      test("moves to the images' file picker", async () => {
        await renderConnectedEditor();
        await typeInto(input('English meaning'), 'fish');
        await clickName('image');
        expect(document.activeElement).toBe(fileInputIn('Images'));
      });
    });
  });

  describe("a field named in Claude's findings", () => {
    const findings: NoteCheck = {
      findings: [
        { field: 'gender', problem: 'כלב is masculine.' },
        { field: 'notes', problem: 'The note contradicts the gender.' },
      ],
    };

    async function checkKelev() {
      await renderConnectedEditor({ check: () => findings }, kelevNote());
      await fireEvent.click(saveBar().getByRole('button', { name: /^Check only/ }));
      await saveBar().findByText('Claude found these. Fix what you agree with:');
    }

    test('moves to its textarea when clicked', async () => {
      await checkKelev();
      await clickName('Notes');
      expect(document.activeElement).toBe(noteField('Notes'));
    });

    test('moves to the chosen chip when clicked', async () => {
      await checkKelev();
      await clickName('Gender');
      expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Masculine' }));
    });
  });
});
