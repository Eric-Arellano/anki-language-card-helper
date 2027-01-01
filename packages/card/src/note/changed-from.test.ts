import { describe, expect, test } from 'vitest';
import { attachmentsChange, listChange, pairRows, textChange, withoutRow } from './changed-from.ts';

describe('textChange', () => {
  test('finds nothing to compare without a held value', () => {
    expect(textChange(undefined, 'כְּלָבִים')).toBeUndefined();
  });

  test('finds no change in the same text, however it is normalized', () => {
    // שָׁ with its qamats and shin dot in either order, which NFC puts in one.
    expect(textChange('שָׁ', 'שָׁ')).toBeUndefined();
  });

  test('finds no change between two blanks', () => {
    expect(textChange('', '  ')).toBeUndefined();
  });

  test('calls a value in a blank field added', () => {
    expect(textChange('', 'כְּלָבִים')).toEqual({ kind: 'added' });
  });

  test('calls a blanked value cleared, keeping what it was', () => {
    expect(textChange('כְּלָבִים', ' ')).toEqual({ kind: 'cleared', was: 'כְּלָבִים' });
  });

  test('calls another value changed, keeping what it was', () => {
    expect(textChange('כְּלָבִים', 'כְּלָבוֹת')).toEqual({ kind: 'changed', was: 'כְּלָבִים' });
  });
});

describe('listChange', () => {
  function joined(values: readonly string[]) {
    return values.join('; ');
  }

  test('finds nothing to compare without a held list', () => {
    expect(listChange(undefined, ['dog'], joined)).toBeUndefined();
  });

  test('finds no change in the same items', () => {
    expect(listChange(['dog', 'hound'], ['dog', 'hound'], joined)).toBeUndefined();
  });

  test('finds no change between two empty lists', () => {
    expect(listChange([], [], joined)).toBeUndefined();
  });

  test('calls items in an empty list added', () => {
    expect(listChange([], ['dog'], joined)).toEqual({ kind: 'added' });
  });

  test('calls an emptied list cleared, describing what it held', () => {
    expect(listChange(['dog', 'hound'], [], joined)).toEqual({
      kind: 'cleared',
      was: 'dog; hound',
    });
  });

  test('calls a reordered list changed', () => {
    expect(listChange(['dog', 'hound'], ['hound', 'dog'], joined)).toEqual({
      kind: 'changed',
      was: 'dog; hound',
    });
  });

  test('calls a longer list changed', () => {
    expect(listChange(['dog'], ['dog', 'hound'], joined)).toEqual({ kind: 'changed', was: 'dog' });
  });
});

describe('pairRows', () => {
  function pair(held: string[], now: string[], began?: (row: string) => number | undefined) {
    return pairRows(held, now, {
      fields: (row) => [row],
      isBlank: (row) => row.trim() === '',
      began,
    });
  }

  test('pairs each row with the held row at its index while nothing moved', () => {
    expect(pair(['dog', 'hound'], ['dog', 'hound'])).toEqual({
      was: ['dog', 'hound'],
      removed: [],
    });
  });

  test('pairs the same text however it is normalized', () => {
    // שָׁ with its qamats and shin dot in either order, which NFC puts in one.
    expect(pair(['שָׁ'], ['שָׁ'])).toEqual({ was: ['שָׁ'], removed: [] });
  });

  describe('once a row is removed', () => {
    test('lists that row, and pairs the rest with what they hold', () => {
      expect(pair(['dog', 'hound', 'cur'], ['hound', 'cur'])).toEqual({
        was: ['hound', 'cur'],
        removed: [{ index: 0, row: 'dog', at: 0 }],
      });
    });

    test('puts it back after the row paired with the held row before it', () => {
      expect(pair(['dog', 'hound', 'cur'], ['dog', 'cur']).removed).toEqual([
        { index: 1, row: 'hound', at: 1 },
      ]);
    });

    test('leaves out a blank one', () => {
      expect(pair(['dog', ' '], ['dog']).removed).toEqual([]);
    });
  });

  test('pairs moved rows with what they hold', () => {
    expect(pair(['dog', 'hound'], ['hound', 'dog'])).toEqual({
      was: ['hound', 'dog'],
      removed: [],
    });
  });

  test('pairs an edited row with the held row left over, in order', () => {
    expect(pair(['dog', 'hound', 'cur'], ['dog', 'hounds', 'cur'])).toEqual({
      was: ['dog', 'hound', 'cur'],
      removed: [],
    });
  });

  describe('knowing which held row each row began as', () => {
    test('pairs an edited row with it, past a removed one', () => {
      // `hounds` began as `hound`, and `dog` above it was removed.
      expect(pair(['dog', 'hound'], ['hounds'], () => 1)).toEqual({
        was: ['hound'],
        removed: [{ index: 0, row: 'dog', at: 0 }],
      });
    });

    test('pairs a row it doesn’t know by what it holds', () => {
      const began = new Map([['hounds', 1]]);
      expect(pair(['dog', 'hound'], ['dog', 'hounds'], (row) => began.get(row))).toEqual({
        was: ['dog', 'hound'],
        removed: [],
      });
    });

    test('ignores an index Anki holds no row at', () => {
      expect(pair(['dog'], ['dog'], () => 5)).toEqual({ was: ['dog'], removed: [] });
    });
  });

  test('pairs a row past what Anki holds with nothing', () => {
    expect(pair(['dog'], ['dog', 'hound'])).toEqual({ was: ['dog', undefined], removed: [] });
  });

  test('compares every field of a row', () => {
    function fields(row: { hebrew: string; english: string }) {
      return [row.hebrew, row.english];
    }
    const dog = { hebrew: 'כלב', english: 'dog' };
    const hound = { hebrew: 'כלב', english: 'hound' };
    expect(pairRows([dog, hound], [hound], { fields, isBlank: () => false })).toEqual({
      was: [hound],
      removed: [{ index: 0, row: dog, at: 0 }],
    });
  });
});

describe('withoutRow', () => {
  test('removes the row at the index', () => {
    expect(withoutRow(['dog', 'hound', 'cur'], 1, () => '')).toEqual(['dog', 'cur']);
  });

  test('clears the last row rather than removing it', () => {
    expect(withoutRow(['dog'], 0, () => '')).toEqual(['']);
  });
});

describe('attachmentsChange', () => {
  const stored = { kind: 'stored', filename: 'pronunciation_he_כלב.mp3' } as const;

  test('finds no change in the same filenames', () => {
    expect(attachmentsChange([stored], [{ ...stored }], 'recording')).toBeUndefined();
  });

  test('counts what it held', () => {
    expect(attachmentsChange([stored, stored], [], 'image')).toEqual({
      kind: 'cleared',
      was: '2 images',
    });
  });
});
