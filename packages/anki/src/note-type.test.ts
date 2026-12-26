import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import {
  ANKI_FIELDS,
  DECK,
  FIELD_NAMES,
  fieldKeyNamed,
  fieldLabelNamed,
  NOTE_TYPE,
  shownFieldGroups,
  TAGS,
  toAnkiFields,
} from './note-type.ts';

const hints = {
  group: 'Hints and examples',
  fields: ['productionContext', 'readingContext', 'examples'],
};
const notes = { group: 'Notes', fields: ['notes'] };
const variantsAndNotes = [
  {
    group: 'Unusual variants',
    fields: ['variant1Prompt', 'variant1Answer', 'variant2Prompt', 'variant2Answer'],
  },
  notes,
];

describe('fieldKeyNamed', () => {
  test('finds the key of a field by its Anki name', () => {
    expect(fieldKeyNamed('Production context')).toBe('productionContext');
  });

  test('finds none for a field note-type.ts does not name', () => {
    expect(fieldKeyNamed('Mnemonic')).toBeUndefined();
  });
});

describe('fieldLabelNamed', () => {
  test("gives the editor's name for a field by its Anki name", () => {
    expect(fieldLabelNamed('Production context')).toBe('Hint for remembering the Hebrew');
  });

  test('keeps the Anki name of a field note-type.ts does not name', () => {
    expect(fieldLabelNamed('Mnemonic')).toBe('Mnemonic');
  });
});

describe('shownFieldGroups', () => {
  describe('for a noun', () => {
    test('shows none of the fields its inputs write', () => {
      expect(shownFieldGroups(fieldNames, 'noun')).toEqual([hints, ...variantsAndNotes]);
    });
  });

  describe('for a verb', () => {
    test('shows none of the fields its inputs write, nor forms', () => {
      expect(shownFieldGroups(fieldNames, 'verb')).toEqual([hints, ...variantsAndNotes]);
    });
  });

  describe('for an adjective', () => {
    test('shows variants but not forms, which its inputs write', () => {
      expect(shownFieldGroups(fieldNames, 'adjective')).toEqual([hints, ...variantsAndNotes]);
    });
  });

  describe('for an adverb', () => {
    test('shows neither forms nor variants', () => {
      expect(shownFieldGroups(fieldNames, 'adverb')).toEqual([hints, notes]);
    });
  });

  describe('for a preposition', () => {
    test('shows forms and variants', () => {
      expect(shownFieldGroups(fieldNames, 'preposition')).toEqual([
        { group: 'Grammar', fields: ['forms'] },
        hints,
        ...variantsAndNotes,
      ]);
    });
  });

  describe('for a phrase', () => {
    test('shows variants but not forms', () => {
      expect(shownFieldGroups(fieldNames, 'phrase')).toEqual([hints, ...variantsAndNotes]);
    });
  });

  describe('for any other word', () => {
    test('shows forms only', () => {
      expect(shownFieldGroups(fieldNames, 'other')).toEqual([
        { group: 'Grammar', fields: ['forms'] },
        hints,
        ...variantsAndNotes,
      ]);
    });
  });

  describe('when Anki orders fields differently', () => {
    test('keeps its order within a group', () => {
      expect(shownFieldGroups(['Notes', 'Reading context', 'Examples'], 'noun')).toEqual([
        { group: 'Hints and examples', fields: ['readingContext', 'examples'] },
        { group: 'Notes', fields: ['notes'] },
      ]);
    });
  });

  describe('when Anki has a field note-type.ts does not name', () => {
    test('leaves it out', () => {
      expect(shownFieldGroups(['Notes', 'Comments'], 'noun')).toEqual([
        { group: 'Notes', fields: ['notes'] },
      ]);
    });
  });
});

describe('toAnkiFields', () => {
  test('names every field as Anki does, blank where there is no value', () => {
    expect(toAnkiFields((key) => (key === 'meanings' ? 'fish' : undefined))).toEqual({
      ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
      Meanings: 'fish',
    });
  });
});

describe('FIELD_NAMES', () => {
  // Two keys naming one field would make composition a guess about which one it fills.
  test('names each field once', () => {
    expect(new Set(FIELD_NAMES).size).toBe(FIELD_NAMES.length);
  });
});

describe('ANKI_FIELDS', () => {
  test('describes each field in few enough characters for one line', () => {
    const tooLong = ANKI_FIELDS.filter(({ description }) => description.length > 55);
    expect(tooLong).toEqual([]);
  });

  test("describes no field with what would end or escape Anki's CSS string", () => {
    expect(ANKI_FIELDS.filter(({ description }) => /["\\\n]/.test(description))).toEqual([]);
  });

  test('calls every field optional but those the card helper requires or fills in', () => {
    const notOptional = ANKI_FIELDS.filter(
      ({ description }) => !description.startsWith('Optional. '),
    );
    expect(notOptional.map(({ name }) => name)).toEqual([
      'Word',
      'Word pointed',
      'Meanings',
      'Answer',
      'Answer pointed',
      'Part of speech',
      'Gender',
      'Forms',
      'Binyan',
    ]);
  });

  test('collapses only the last fields', () => {
    const firstCollapsed = ANKI_FIELDS.findIndex(({ collapsed }) => collapsed);
    expect(ANKI_FIELDS.map(({ collapsed }) => collapsed)).toEqual(
      ANKI_FIELDS.map((_, index) => index >= firstCollapsed),
    );
  });
});

describe("the add-on's copy of the note type", () => {
  // After a change you meant, `pnpm --filter @anki-hebrew/anki test note-type.test -u` rewrites it.
  test('matches note-type.ts', async () => {
    const noteType = { deck: DECK, noteType: NOTE_TYPE, tags: TAGS, fields: ANKI_FIELDS };
    await expect(`${JSON.stringify(noteType, null, 2)}\n`).toMatchFileSnapshot(
      '../../../apps/addon/src/hebrew_editor/note-type.json',
    );
  });
});
