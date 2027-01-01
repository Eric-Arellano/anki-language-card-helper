// What the review before a save shows of a field it changes.

import { ankiFieldAsLinesOfRuns, type TextRun } from '@anki-hebrew/anki/field-lines.ts';
import { FIELDS } from '@anki-hebrew/anki/note-type.ts';
import { withNoPrepositionShown } from '../meanings/html.ts';
import { isNoReadingHint } from '../reading-hint/reading-hint.ts';

export type DiffLine = { runs: readonly TextRun[]; changed: boolean };

export type FieldDiff =
  | { kind: 'lines'; before: readonly DiffLine[]; after: readonly DiffLine[] }
  // Only markup that the lines don't show, such as italics or the `<bdi>` around an example.
  | { kind: 'formattingOnly' };

function linesOf(name: string, html: string): TextRun[][] {
  if (isNoReadingHint(html)) return [[{ text: 'No hint', bold: false }]];
  // As `changedFields` compares them, so a line never counts as changed for how its niqqud is stored.
  const text = html.normalize('NFC');
  return ankiFieldAsLinesOfRuns(
    name === FIELDS.meanings.name ? withNoPrepositionShown(text) : text,
  );
}

/** How the field called `name` changes, line by line. A blank side has no lines. */
export function fieldDiff(name: string, beforeHtml: string, afterHtml: string): FieldDiff {
  const before = linesOf(name, beforeHtml);
  const after = linesOf(name, afterHtml);
  if (JSON.stringify(before) === JSON.stringify(after)) return { kind: 'formattingOnly' };

  const keysBefore = new Set(before.map((line) => JSON.stringify(line)));
  const keysAfter = new Set(after.map((line) => JSON.stringify(line)));
  // Then the change is in the lines' order or number, which no one line shows.
  const sameLines = keysBefore.symmetricDifference(keysAfter).size === 0;
  function marked(lines: readonly TextRun[][], otherKeys: ReadonlySet<string>): DiffLine[] {
    return lines.map((runs) => ({
      runs,
      changed: sameLines || !otherKeys.has(JSON.stringify(runs)),
    }));
  }
  return { kind: 'lines', before: marked(before, keysAfter), after: marked(after, keysBefore) };
}
