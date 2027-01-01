import { realField } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { NO_READING_HINT } from '../reading-hint/reading-hint.ts';
import { type DiffLine, fieldDiff } from './field-diff.ts';

/** Each line as text, with `*` around what is bold and `~` before a line that stays the same. */
function shown(lines: readonly DiffLine[]): string[] {
  return lines.map(({ runs, changed }) => {
    const text = runs.map((run) => (run.bold ? `*${run.text}*` : run.text)).join('');
    return changed ? text : `~${text}`;
  });
}

function shownDiff(name: string, before: string, after: string) {
  const diff = fieldDiff(name, before, after);
  if (diff.kind === 'formattingOnly') return diff.kind;
  return { before: shown(diff.before), after: shown(diff.after) };
}

describe('fieldDiff', () => {
  test('marks only the example whose bold changes', () => {
    const examples = realField('אמא', 'Examples');
    expect(shownDiff('Examples', examples.replace('<b>האמהות</b>', 'האמהות'), examples)).toEqual({
      before: [
        '~*אמא* שלי מבשלת ארוחת ערב. — My mom is cooking dinner.',
        'האמהות מחכות לילדים ליד הגן. — The mothers are waiting for the kids by the kindergarten.',
      ],
      after: [
        '~*אמא* שלי מבשלת ארוחת ערב. — My mom is cooking dinner.',
        '*האמהות* מחכות לילדים ליד הגן. — The mothers are waiting for the kids by the kindergarten.',
      ],
    });
  });

  test('says which meaning takes no preposition', () => {
    const meanings = '1. to go<span class="no-prep"></span><br>2. to wait';
    expect(shownDiff('Meanings', '1. to go<br>2. to wait', meanings)).toEqual({
      before: ['1. to go', '~2. to wait'],
      after: ['1. to go (no preposition)', '~2. to wait'],
    });
  });

  test('tells a word that needs no Reading hint from a blank one', () => {
    expect(shownDiff('Reading hint', '', NO_READING_HINT)).toEqual({
      before: [],
      after: ['No hint'],
    });
  });

  test('marks every line when only their order changes', () => {
    expect(shownDiff('Comments', 'Barks.<br>Bites.', 'Bites.<br>Barks.')).toEqual({
      before: ['Barks.', 'Bites.'],
      after: ['Bites.', 'Barks.'],
    });
  });

  test('says when only markup that the lines leave out changes', () => {
    expect(shownDiff('Comments', 'Barks.', '<i>Barks.</i>')).toBe('formattingOnly');
  });
});
