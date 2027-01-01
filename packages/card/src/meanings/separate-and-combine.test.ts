import { describe, expect, test } from 'vitest';
import { offered } from '../testing/meaning-lines.ts';
import { withLineOffCard } from './edit-list.ts';
import type { MeaningLine, OfferedLine } from './line.ts';
import { separatedLines, withLineSeparated, withLinesCombined } from './separate-and-combine.ts';

describe('separating a line that combines definitions', () => {
  // As Claude combined them in `tests/fixtures/claude/meanings-yashav.json`.
  const BE_SITTING = 'to sit, to be in a position with the torso upright and the legs supported';
  const SIT_DOWN = 'to sit, to move into such a position';

  function part(definition: string, english: string): OfferedLine {
    return {
      ...offered(definition, { key: `${BE_SITTING} ${definition}`, english, claude: { english } }),
      definitionWording: { source: 'wiktionary', english: definition },
    };
  }

  const toSit = offered(BE_SITTING, {
    english: 'to sit, sit down',
    preposition: 'none',
    definitions: [BE_SITTING, SIT_DOWN],
    onCard: 'started',
    claude: { english: 'to sit, sit down' },
    parts: [part(BE_SITTING, 'to be sitting'), part(SIT_DOWN, 'to sit down')],
  });
  const { parts: _, ...combinedAs } = toSit;
  const typed: MeaningLine = { english: 'to dwell', preposition: 'ב' };

  function separate(line: OfferedLine = toSit): [OfferedLine, OfferedLine] {
    return withLineSeparated([line], line) as [OfferedLine, OfferedLine];
  }

  describe('withLineSeparated', () => {
    test('puts a line for each in its place, with its preposition, on the card if it was', () => {
      const separated = { preposition: 'none', onCard: 'started', combinedAs };
      expect(withLineSeparated([typed, toSit], toSit)).toEqual([
        typed,
        { ...part(BE_SITTING, 'to be sitting'), ...separated },
        { ...part(SIT_DOWN, 'to sit down'), ...separated },
      ]);
    });

    test('leaves each off the card, if the line was', () => {
      const [removed] = withLineOffCard([toSit], toSit) as [OfferedLine];
      expect(separate(removed).map(({ onCard }) => onCard)).toEqual(['no', 'no']);
    });

    test('repeats Claude’s disagreement, but not its words', () => {
      const note = { preposition: 'none', instead: 'על', text: 'The seat follows על.' } as const;
      const noted = { ...toSit, claude: { ...toSit.claude, note } };
      expect(separate(noted).map(({ claude }) => claude?.note)).toEqual([
        note,
        { preposition: 'none', instead: 'על' },
      ]);
      const { instead: _, ...remark } = note;
      const remarked = { ...toSit, claude: { ...toSit.claude, note: remark } };
      expect(separate(remarked).map(({ claude }) => claude?.note)).toEqual([remark, undefined]);
    });

    test('changes nothing for a line that combines none', () => {
      expect(withLineSeparated([typed], typed)).toEqual([typed]);
    });
  });

  describe('separatedLines', () => {
    const [first, second] = separate();

    test('is all of them, in either order, while they are next to each other', () => {
      expect(separatedLines([typed, first, second], second)).toEqual([first, second]);
      expect(separatedLines([second, first, typed], second)).toEqual([second, first]);
    });

    test('leaves out those of another line separated next to it', () => {
      const [other] = separate({ ...toSit, key: SIT_DOWN });
      expect(separatedLines([first, second, other], first)).toEqual([first, second]);
    });

    test('is none once another line is between them', () => {
      expect(separatedLines([first, typed, second], first)).toEqual([]);
    });

    test('is none for one left alone on the card', () => {
      expect(separatedLines([typed, second], second)).toEqual([]);
    });

    test('is none for a line that wasn’t separated', () => {
      expect(separatedLines([typed, first, second], typed)).toEqual([]);
      expect(separatedLines([toSit], toSit)).toEqual([]);
    });
  });

  describe('withLinesCombined', () => {
    test('gives back the line as it was, where the first of them on the card is', () => {
      const [first, second] = separate();
      expect(withLinesCombined([first, typed, second], second)).toEqual([toSit, typed]);
      const off: OfferedLine = { ...first, onCard: 'no' };
      expect(withLinesCombined([off, typed, second], second)).toEqual([typed, toSit]);
    });

    test('keeps the edits to each line for the next time it is separated', () => {
      const [first, second] = separate();
      const edited = { ...second, english: 'to take a seat' };
      const [combined] = withLinesCombined([first, edited], first) as [OfferedLine];
      expect(separate(combined)).toEqual([first, edited]);
    });

    test('leaves Claude’s words under only the first line, once their order has changed', () => {
      const note = { preposition: 'none', text: 'The seat follows על.' } as const;
      const [first, second] = separate({ ...toSit, claude: { ...toSit.claude, note } });
      const [combined] = withLinesCombined([second, first], second) as [OfferedLine];
      expect(separate(combined).map(({ english, claude }) => [english, claude?.note])).toEqual([
        ['to sit down', note],
        ['to be sitting', undefined],
      ]);
    });

    test('is on the card if any of them was, as the learner’s choice if one was', () => {
      const [first, second] = separate();
      const chosen: OfferedLine = { ...first, onCard: 'chosen' };
      const off: OfferedLine = { ...second, onCard: 'no' };
      const toSitChosen: OfferedLine = { ...toSit, onCard: 'chosen' };
      const bothOff: OfferedLine[] = [{ ...first, onCard: 'no' }, off];
      expect(withLinesCombined([chosen, second], chosen)).toEqual([toSitChosen]);
      expect(withLinesCombined([first, off], first)[0]?.onCard).toBe('started');
      expect(withLinesCombined(bothOff, off)).toStrictEqual([{ ...toSitChosen, onCard: 'no' }]);
    });

    test('takes a preposition they agree on, and otherwise keeps its own', () => {
      const [first, second] = separate().map(
        (line): OfferedLine => ({
          ...line,
          preposition: 'על',
        }),
      ) as [OfferedLine, OfferedLine];
      expect(withLinesCombined([first, second], first)[0]?.preposition).toBe('על');
      const { preposition: _, ...unchosen } = second;
      expect(withLinesCombined([first, unchosen], first)[0]?.preposition).toBe('none');
    });

    test('changes nothing for a line that wasn’t separated', () => {
      expect(withLinesCombined([typed], typed)).toEqual([typed]);
    });
  });
});
