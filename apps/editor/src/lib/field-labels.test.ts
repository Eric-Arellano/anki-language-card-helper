import { describe, expect, test } from 'vitest';
import { fieldLabelNamed } from './field-labels.ts';

describe('fieldLabelNamed', () => {
  test("gives the editor's name for a field by its Anki name", () => {
    expect(fieldLabelNamed('Word')).toBe('Word, without niqqud');
  });

  test('keeps the Anki name of a field note-type.ts does not name', () => {
    expect(fieldLabelNamed('Mnemonic')).toBe('Mnemonic');
  });
});
