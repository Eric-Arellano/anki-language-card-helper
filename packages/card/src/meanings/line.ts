import {
  GOVERNED_PREPOSITIONS,
  type GovernedPreposition,
  POINTED_PREPOSITIONS,
} from '@anki-hebrew/hebrew/preposition.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';

export const PREPOSITION_CHOICES = [...GOVERNED_PREPOSITIONS, 'none'] as const;

export type PrepositionChoice = (typeof PREPOSITION_CHOICES)[number];

/** What a verb's meanings choose their prepositions with: any the dictionary names for the verb. */
export type VerbPrepositions = { suggested: readonly GovernedPreposition[] };

/** Pointed, as the card shows it. */
export function prepositionLabel(choice: PrepositionChoice): string {
  return choice === 'none' ? 'None' : POINTED_PREPOSITIONS[choice];
}

// A meaning as the editor holds it. The English is plain text, not HTML. Only a verb's meaning
// takes a preposition, absent until the learner chooses one; another part of speech keeps it only
// so switching back to a verb loses nothing, and never writes it.
export type Meaning = { english: string; preposition?: PrepositionChoice };

// What Claude said about a line, which is there once Claude has answered about it.
export type ClaudeAnswered = {
  /** The wording Claude gave the line, absent where the line kept the wording it had. */
  english?: string;
  note?: PrepositionNote;
  /** The learner's meaning that Claude split the line from. */
  splitFrom?: string;
  imageSearch?: ImageSearch;
};

/** What to search for to find a picture of a meaning, where its own English wouldn't find one. */
export type ImageSearch = {
  phrase: string;
  /** The ways of wording the meaning that the phrase is for: Claude's, Wiktionary's and the learner's. */
  wordings: readonly string[];
};

export type PrepositionNote = {
  /** The line's preposition when Claude answered, which the note is about. */
  preposition: PrepositionChoice;
  /** What Claude would choose, where that isn't the learner's choice. */
  instead?: PrepositionChoice;
  /** Claude's own words. */
  text?: string;
};

/**
 * For a line that stands for a definition, Wiktionary's wording of it or Claude's, whichever the line
 * isn't using, with any edits the learner made while it was.
 */
export type DefinitionWording = { source: 'wiktionary' | 'claude'; english: string };

/**
 * Claude's wording for a meaning the learner worded, which they can swap with their own. `learners`
 * holds theirs while the line uses Claude's.
 */
export type Rewording = { claudes: string; learners?: string };

/**
 * Whether a line is on the card. One that `started` there is on it only because the app put it there,
 * so Claude may still reorder it or take it off. It is `chosen` once the learner adds or moves it.
 */
export type OnCard = 'no' | 'started' | 'chosen';

// A meaning the learner can add to the card or take off it, from Wiktionary or added by Claude. Its
// English may be edited, and keeps the edits while off the card.
export type OfferedLine = Meaning & {
  /** Tells the line from the others however it is reworded, so its row keeps the focus. */
  key: string;
  /** The definitions it stands for, as Wiktionary wrote them. None for a meaning Claude added. */
  definitions: readonly string[];
  onCard: OnCard;
  claude?: ClaudeAnswered;
  /** There once Claude rewords a single definition, for the learner to swap with `english`. */
  definitionWording?: DefinitionWording;
  rewording?: Rewording;
  /** On a line that combines definitions: a line for each alone, with any edits, to separate into. */
  parts?: readonly OfferedLine[];
  /** On one of those lines, while they are separated: the line to combine them into again. */
  combinedAs?: OfferedLine;
};

type TypedFields = Meaning & Pick<OfferedLine, 'claude' | 'rewording'>;

// One the learner typed has no `onCard`, since it is always on the card.
type TypedLine = TypedFields &
  Partial<Record<Exclude<keyof OfferedLine, keyof TypedFields>, never>>;

// A line of the draft's meanings. The draft holds lines off the card too, so undoing a pick drops all
// that the entry offered, and no code has to match a row to its offer by comparing English.
export type MeaningLine = TypedLine | OfferedLine;

export function blankMeaning(): Meaning {
  return { english: '' };
}

export function isBlankMeaning({ english }: Meaning): boolean {
  return english.trim() === '';
}

// Compared after NFC, since a meaning copied from Wiktionary can quote Hebrew, like `[with לְ־ ‘for’]`.
export function holdsEnglish(meaning: Meaning, english: string): boolean {
  return isSamePointedText(meaning.english.trim(), english.trim());
}

export function isOffered(line: MeaningLine): line is OfferedLine {
  return line.key !== undefined;
}

// A typed line stands for a definition it holds word for word, which the list doesn't offer again.
export function standsForAny(line: MeaningLine, definitions: readonly string[]): boolean {
  return isOffered(line)
    ? definitions.some((definition) => line.definitions.includes(definition))
    : holdsAny(line, definitions);
}

export function holdsAny(line: MeaningLine, definitions: readonly string[]): boolean {
  return definitions.some((definition) => holdsEnglish(line, definition));
}

/** The lines on the card, as every typed one is. A blank one counts, as a row to type in. */
export function linesOnCard(lines: readonly MeaningLine[]): MeaningLine[] {
  return lines.filter((line) => !isOffered(line) || line.onCard !== 'no');
}

export function toMeaning({ english, preposition }: MeaningLine): Meaning {
  return preposition === undefined ? { english } : { english, preposition };
}

/** The lines, with a blank row to type in where none is on the card. */
export function withRowToFill(lines: readonly MeaningLine[]): MeaningLine[] {
  return linesOnCard(lines).length === 0 ? [...lines, blankMeaning()] : [...lines];
}

/** What each line on the card says, without where it came from. */
export function meaningsOnCard(lines: readonly MeaningLine[]): Meaning[] {
  return linesOnCard(lines).map(toMeaning);
}

/** Whether the learner put the line on the card, by typing it or by adding it. */
export function isLearnersChoice(line: MeaningLine): boolean {
  return !isOffered(line) || line.onCard === 'chosen';
}

// The wording the line is using, Claude's or Wiktionary's, before the learner edited it.
export function offeredWording({ claude, definitions, definitionWording }: OfferedLine): string {
  const claudes = definitionWording?.source === 'claude' ? undefined : claude?.english;
  return claudes ?? definitions[0] ?? '';
}

/** What the line is called, even once emptied. */
export function englishOrOffered(line: OfferedLine): string {
  return isBlankMeaning(line) ? offeredWording(line) : line.english;
}

/** What Claude would search for to find a picture of the line, until the learner words it another way. */
export function currentImageSearch(line: MeaningLine): string | undefined {
  const imageSearch = line.claude?.imageSearch;
  return imageSearch?.wordings.some((wording) => holdsEnglish(line, wording))
    ? imageSearch.phrase
    : undefined;
}

/** Claude's note about the line's preposition, until the learner chooses another. */
export function currentNote({ claude, preposition }: MeaningLine): PrepositionNote | undefined {
  return claude?.note?.preposition === preposition ? claude?.note : undefined;
}
