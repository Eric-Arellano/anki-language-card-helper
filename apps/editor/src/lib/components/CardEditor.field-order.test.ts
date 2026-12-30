// @vitest-environment jsdom
import { FIELDS } from '@anki-hebrew/anki/note-type.ts';
import { screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { inputId } from '#lib/input-ids.ts';
import { kelevNote } from '#tests/real-notes.ts';
import { renderConnectedEditor } from './testing/editor-page.ts';

describe('CardEditor', () => {
  test.each([
    { title: 'Writing hint and examples', count: 2 },
    { title: 'Unusual variants', count: 4 },
  ])('keeps the order of the note type in “$title”', async ({ title, count }) => {
    await renderConnectedEditor({}, kelevNote({ 'Variant 2 prompt': 'dogs' }));
    const inNoteType = Object.keys(FIELDS).map((field) => inputId(field as keyof typeof FIELDS));
    const section = screen.getByRole('region', { name: title });
    const ids = [...section.querySelectorAll('[id]')]
      .map(({ id }) => id)
      .filter((id) => inNoteType.includes(id));
    expect(ids).toHaveLength(count);
    expect(ids).toEqual(inNoteType.filter((id) => ids.includes(id)));
  });
});
