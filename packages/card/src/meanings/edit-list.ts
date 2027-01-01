import {
  englishOrOffered,
  holdsEnglish,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type Meaning,
  type MeaningLine,
  type OfferedLine,
  standsForAny,
  toMeaning,
  withRowToFill,
} from './line.ts';
import { startingMeanings } from './rare-senses.ts';

/** Whether some line holds `english` exactly, give or take the spaces around it. */
export function holdsMeaning(lines: readonly Meaning[], english: string): boolean {
  return lines.some((line) => holdsEnglish(line, english));
}

/**
 * The lines with each of `definitions` that none of them holds yet, after what the learner typed.
 * On a card with no meaning yet, all but the rare senses start checked. The lines replace a blank
 * row, whose preposition an entry's only definition keeps.
 */
export function withDefinitionsOffered(
  lines: readonly MeaningLine[],
  definitions: readonly string[],
): MeaningLine[] {
  const filled = lines.filter((line) => !isBlankMeaning(line));
  const starting = startingMeanings(filled.length === 0 ? definitions : []);
  const isOnlyMeaning = filled.length === 0 && definitions.length === 1;
  const preposition = isOnlyMeaning
    ? lines.find((line) => line.preposition)?.preposition
    : undefined;
  const offered = definitions.map((definition) => ({
    ...uncheckedOffer(definition),
    ...(preposition && { preposition }),
    ...(starting.has(definition) && { checked: true, startedChecked: true as const }),
  }));
  const unlisted = withoutListed(offered, lines);
  return unlisted.length === 0 && filled.length === 0 ? [...lines] : [...filled, ...unlisted];
}

/**
 * The lines, then each of `definitions` that none of them holds yet, unchecked. A blank row stays, since
 * the learner may be about to type in it.
 */
export function withDefinitionsAppended(
  lines: readonly MeaningLine[],
  definitions: readonly string[],
): MeaningLine[] {
  return [...lines, ...withoutListed(definitions.map(uncheckedOffer), lines)];
}

function uncheckedOffer(definition: string): OfferedLine {
  return { english: definition, key: definition, definitions: [definition], checked: false };
}

// An entry can repeat a definition, and Claude may have reworded a line that stands for one.
function withoutListed(
  offered: readonly OfferedLine[],
  lines: readonly MeaningLine[],
): OfferedLine[] {
  return offered.filter(({ english }, index) => {
    const others = [...lines, ...offered.slice(0, index)];
    return !holdsMeaning(others, english) && !others.some((line) => standsForAny(line, [english]));
  });
}

/** The lines with `line` on the card, after the others there but before any row still to type in. */
export function withLineAdded(lines: readonly MeaningLine[], line: OfferedLine): MeaningLine[] {
  const last = linesOnCard(lines).findLast((other) => !isBlankMeaning(other));
  // With nothing else on the card, a blank row is only there to fill.
  const others = lines.filter(
    (other) => other !== line && (last !== undefined || isOffered(other) || !isBlankMeaning(other)),
  );
  const at = last === undefined ? 0 : others.indexOf(last) + 1;
  return others.toSpliced(at, 0, { ...line, checked: true });
}

// Edits are kept for the next time it is added, but an emptied line would leave nothing to add.
function unchecked({ startedChecked: _, ...line }: OfferedLine): OfferedLine {
  return { ...line, english: englishOrOffered(line), checked: false };
}

/**
 * The lines with `line` off the card: offered again if it was offered, or else gone. A blank row takes
 * the place of the last one on the card, so there is always one to type in.
 */
export function withLineOffCard(lines: readonly MeaningLine[], line: MeaningLine): MeaningLine[] {
  const left = lines.flatMap((other) => {
    if (other !== line) return [other];
    return isOffered(other) ? [unchecked(other)] : [];
  });
  return withRowToFill(left);
}

function asLearnersChoice(line: MeaningLine): MeaningLine {
  if (!isOffered(line)) return line;
  const { startedChecked: _, ...chosen } = line;
  return chosen;
}

/** The lines with `line` traded with its neighbour `by` rows away on the card, if there is one. */
export function withLineMoved(
  lines: readonly MeaningLine[],
  line: MeaningLine,
  by: -1 | 1,
): MeaningLine[] {
  const rows = linesOnCard(lines);
  const neighbour = rows[rows.indexOf(line) + by];
  if (neighbour === undefined) return [...lines];
  return lines.map((other) => {
    if (other === line) return asLearnersChoice(neighbour);
    return other === neighbour ? asLearnersChoice(line) : other;
  });
}

/**
 * The lines with `row`, which Anki holds, back as the card's row `at`. It adds its line
 * again where that is still offered, so a meaning never shows twice.
 */
export function withLineRestored(
  lines: readonly MeaningLine[],
  row: MeaningLine,
  at: number,
): MeaningLine[] {
  const offered = lines.find((line) => isOffered(line) && !line.checked && line.key === row.key);
  const others = lines.filter((line) => line !== offered);
  const next = linesOnCard(others)[at];
  return others.toSpliced(
    next === undefined ? others.length : others.indexOf(next),
    0,
    offered === undefined ? toMeaning(row) : { ...row },
  );
}

/**
 * The lines without each unchecked one that says what a line on the card does, or would in Claude's
 * wording for it.
 */
export function withoutRepeatedOffers(lines: readonly MeaningLine[]): MeaningLine[] {
  const onCard = linesOnCard(lines);
  return lines.filter(
    (line) =>
      !isOffered(line) ||
      line.checked ||
      !onCard.some(
        (other) =>
          (line.preposition === undefined || line.preposition === other.preposition) &&
          (holdsEnglish(line, other.english) ||
            (other.rewording !== undefined && holdsEnglish(line, other.rewording.claudes))),
      ),
  );
}
