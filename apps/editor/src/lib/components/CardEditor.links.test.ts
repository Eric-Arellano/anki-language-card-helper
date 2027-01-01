// @vitest-environment jsdom

import { fireEvent, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { NoteCheck } from '#lib/ai/check.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  choosePartOfSpeech,
  input,
  noteField,
  renderConnectedEditor,
  saveBar,
  typeInto,
  wordInput,
} from './testing/editor-page.ts';

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
});

async function clickName(name: string) {
  await fireEvent.click(saveBar().getByRole('link', { name }));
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
        expect(document.activeElement).toBe(wordInput());
        expect(scroll).toHaveBeenCalledWith({ block: 'center' });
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

      test('moves to the first meaning', async () => {
        await renderConnectedEditor();
        await typeInto(wordInput(), 'ללכת');
        await clickName('English meaning');
        expect(document.activeElement).toBe(input('English meaning'));
      });
    });
  });

  describe("a field named in Claude's findings", () => {
    const findings: NoteCheck = {
      findings: [
        { field: 'gender', problem: 'כלב is masculine.' },
        { field: 'comments', problem: 'The note contradicts the gender.' },
      ],
    };

    async function checkKelev() {
      await renderConnectedEditor(
        { check: () => findings },
        kelevNote({ Comments: 'כלב is feminine.' }),
      );
      await fireEvent.click(saveBar().getByRole('button', { name: /^Check only/ }));
      await saveBar().findByText('Claude found these. Fix what you agree with:');
    }

    test('moves to its textarea when clicked', async () => {
      await checkKelev();
      await clickName('Comments');
      expect(document.activeElement).toBe(noteField('Comments'));
    });

    test('shows the grammar’s fields, and moves to the chosen chip', async () => {
      await checkKelev();
      expect(screen.queryByRole('radio', { name: 'Masculine' })).toBeNull();
      await clickName('Gender');
      expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Masculine' }));

      // The second chip, since the first is where a choice not made goes.
      const feminine = screen.getByRole('radio', { name: 'Feminine' });
      await fireEvent.click(feminine);
      await clickName('Gender');
      expect(document.activeElement).toBe(feminine);
    });
  });
});
