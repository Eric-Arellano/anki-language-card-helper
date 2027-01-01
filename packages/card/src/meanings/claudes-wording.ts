import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import {
  type DefinitionWording,
  englishOrOffered,
  holdsEnglish,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type MeaningLine,
  type OfferedLine,
  offeredWording,
  type Rewording,
} from './line.ts';

/** The lines with `line` in the other wording of its definition, keeping the edits to the one it had. */
export function withDefinitionWordingSwapped(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): MeaningLine[] {
  if (line.definitionWording === undefined) return [...lines];
  const { source, english } = line.definitionWording;
  // Claude's rewording was of the wording that goes.
  const { rewording: _, ...rest } = line;
  const swapped: OfferedLine = {
    ...rest,
    english,
    definitionWording: {
      source: source === 'claude' ? 'wiktionary' : 'claude',
      english: englishOrOffered(line),
    },
  };
  return lines.map((other) => (other === line ? swapped : other));
}

/** The wording to offer under `line` in place of its own, and whether the learner edited it. */
export function swappableDefinitionWording(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): (DefinitionWording & { isEdited: boolean }) | undefined {
  if (line.definitionWording === undefined || !speaksForItsDefinitions(lines, line))
    return undefined;
  const { source, english } = line.definitionWording;
  const original = source === 'claude' ? line.claude?.english : line.definitions[0];
  return { source, english, isEdited: !isSamePointedText(english, original ?? '') };
}

/** What `line` changes to in the wording that `rewording` holds, keeping its own in its place. */
export function rewordingSwapped(line: MeaningLine): { english: string; rewording?: Rewording } {
  const { english, rewording } = line;
  if (rewording === undefined) return { english };
  const { claudes, learners } = rewording;
  return learners === undefined
    ? { english: claudes, rewording: { claudes, learners: english } }
    : { english: learners, rewording: { claudes: isBlankMeaning(line) ? claudes : english } };
}

/**
 * The wording to offer under `line` that its rewording holds, and whose it is. Claude's isn't offered
 * while another line puts it on the card, which would then say it twice.
 */
export function swappableRewording(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): { source: 'claude' | 'learner'; english: string } | undefined {
  if (line.rewording === undefined) return undefined;
  const { claudes, learners } = line.rewording;
  const english = learners ?? claudes;
  if (isBlankMeaning({ english }) || holdsEnglish(line, english)) return undefined;
  if (learners !== undefined) return { source: 'learner', english };
  const isOnCard = linesOnCard(lines).some(
    (other) =>
      other !== line && other.preposition === line.preposition && holdsEnglish(other, english),
  );
  return isOnCard ? undefined : { source: 'claude', english };
}

/** Wiktionary's definitions to list under `line`, where Claude combined several into it. */
export function combinedDefinitions(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): readonly string[] {
  if (!isOffered(line) || line.definitions.length < 2) return [];
  return speaksForItsDefinitions(lines, line) ? line.definitions : [];
}

/** How a line of Claude's came to be: `from` is what Claude split it from, and empty for a new meaning. */
export type NewFromClaude = { from: readonly string[] };

/** Says that `line` is new from Claude, unless it is the one that speaks for its definitions. */
export function newFromClaude(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): NewFromClaude | undefined {
  if (!isOffered(line) || line.claude?.english === undefined) return undefined;
  const { definitions, claude } = line;
  if (definitions.length === 0) {
    return { from: claude.splitFrom === undefined ? [] : [claude.splitFrom] };
  }
  return speaksForItsDefinitions(lines, line) ? undefined : { from: definitions };
}

// Where Claude made several lines of the same definitions, only one offers their wording or lists
// them: the one in Wiktionary's wording, or else the first. Otherwise a line could offer the wording
// that another already has.
function speaksForItsDefinitions(lines: readonly MeaningLine[], line: OfferedLine): boolean {
  const alike = lines.filter(
    (other): other is OfferedLine =>
      isOffered(other) &&
      other.claude?.english !== undefined &&
      other.definitions.length === line.definitions.length &&
      other.definitions.every((definition) => line.definitions.includes(definition)),
  );
  return line === (alike.find(hasWiktionarysOffer) ?? alike[0]);
}

function hasWiktionarysOffer(line: OfferedLine): boolean {
  return isSamePointedText(offeredWording(line), line.definitions[0] ?? '');
}
