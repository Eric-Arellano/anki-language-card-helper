// Whether “Improve with Claude” has anything left to do for a word's meanings, and what it did.

import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { swappableRewording } from '../meanings/claudes-wording.ts';
import { filledMeanings } from '../meanings/filled.ts';
import {
  currentNote,
  holdsEnglish,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type Meaning,
  type MeaningLine,
  offeredWording,
} from '../meanings/line.ts';
import type { MeaningsRequest } from './requests.ts';

/** What Claude's last answer covers, and what came of it. */
export type MeaningsAnswered = {
  word: string;
  /** Every wording of a meaning that Claude has seen or offered, with its preposition. */
  seen: ReadonlySet<string>;
  outcome: MeaningsOutcome;
};

export type MeaningsOutcome =
  /** The card itself changed. */
  | 'improved'
  /** The card is as it was, with something of Claude's to choose or to read. */
  | 'suggested'
  | 'unchanged';

type WordAsked = Pick<MeaningsRequest, 'word' | 'wordPointed' | 'partOfSpeech'>;

/** What Claude's answer to `asked` covers, where it improved the lines `before` into `after`. */
export function meaningsAnswered(
  asked: MeaningsRequest,
  before: readonly MeaningLine[],
  after: readonly MeaningLine[],
): MeaningsAnswered {
  return {
    word: wordKey(asked),
    seen: new Set(
      [...asked.meanings, ...after.flatMap((line) => meaningsSeen(asked, line))].map((meaning) =>
        meaningKey(meaning, asked.partOfSpeech),
      ),
    ),
    outcome: outcomeOf(asked.partOfSpeech, before, after),
  };
}

function wordKey({ word, wordPointed, partOfSpeech }: WordAsked): string {
  return JSON.stringify([word.trim(), wordPointed.trim(), partOfSpeech]);
}

function meaningKey({ english, preposition }: Meaning, partOfSpeech: PartOfSpeech): string {
  return JSON.stringify([
    english.trim().normalize('NFC'),
    partOfSpeech === 'verb' ? (preposition ?? null) : null,
  ]);
}

// What the learner can put on the card from a line Claude answered about, without typing.
function meaningsSeen(asked: MeaningsRequest, line: MeaningLine): Meaning[] {
  if (line.claude === undefined) return [];
  const { preposition } = line;
  const instead = line.claude.note?.instead;
  const wordings = isEditedSince(asked, line) ? otherWordingsOf(line) : wordingsOf(line);
  return wordings.flatMap((english) => [
    { english, ...(preposition && { preposition }) },
    ...(instead === undefined ? [] : [{ english, preposition: instead }]),
  ]);
}

// The learner can edit a line while Claude answers, which leaves Claude's earlier answer on it.
function isEditedSince(asked: MeaningsRequest, line: MeaningLine): boolean {
  const isAsked = asked.meanings.some(({ english }) => holdsEnglish(line, english));
  return !isAsked && !(isOffered(line) && holdsEnglish(line, offeredWording(line)));
}

function wordingsOf(line: MeaningLine): string[] {
  return [line.english, ...otherWordingsOf(line)];
}

// Every wording that a click on the line can bring to the card in place of its own.
function otherWordingsOf({
  definitionWording,
  rewording,
  parts = [],
  combinedAs,
}: MeaningLine): string[] {
  return [
    ...(definitionWording === undefined ? [] : [definitionWording.english]),
    ...(rewording === undefined ? [] : [rewording.claudes]),
    ...(rewording?.learners === undefined ? [] : [rewording.learners]),
    ...[...parts, ...(combinedAs === undefined ? [] : [combinedAs])].flatMap(wordingsOf),
  ];
}

function outcomeOf(
  partOfSpeech: PartOfSpeech,
  before: readonly MeaningLine[],
  after: readonly MeaningLine[],
): MeaningsOutcome {
  function keysOf(lines: readonly MeaningLine[]): string[] {
    return lines.map((line) => meaningKey(line, partOfSpeech));
  }
  const isCardChanged =
    JSON.stringify(keysOf(linesOnCard(before))) !== JSON.stringify(keysOf(linesOnCard(after)));
  if (isCardChanged) return 'improved';
  const listed = new Set(keysOf(before));
  // A suggestion from an earlier answer counts while it still shows, since “no changes” above it
  // would contradict it.
  const hasSuggestion =
    keysOf(after).some((key) => !listed.has(key)) ||
    after.some(
      (line) =>
        swappableRewording(after, line)?.source === 'claude' ||
        (partOfSpeech === 'verb' && currentNote(line) !== undefined),
    );
  return hasSuggestion ? 'suggested' : 'unchanged';
}

/**
 * Whether Claude has something to do for a word's meanings. It is done until the learner edits what
 * Claude answered about, so that a second click doesn't pay for the same answer. Choosing among the
 * wordings and meanings offered isn't an edit. `answered` lasts only as long as the editor is open,
 * so a word opened again can always be improved.
 */
// *Rejected: hiding the button when there is nothing to ask, because nothing then says why it went.*
export type MeaningsImprovement =
  | { kind: 'possible' }
  /** Claude answered about everything, but a verb's meaning on the card still has no preposition. */
  | { kind: 'prepositionMissing' }
  | { kind: 'done'; outcome: MeaningsOutcome }
  // `reason` tells the learner why there is nothing to ask for.
  | { kind: 'blocked'; reason: string };

export function meaningsImprovement({
  word,
  wordPointed,
  partOfSpeech,
  meanings: lines,
  answered,
}: {
  word: string;
  wordPointed: string;
  partOfSpeech: PartOfSpeech | undefined;
  meanings: readonly MeaningLine[];
  answered: MeaningsAnswered | undefined;
}): MeaningsImprovement {
  if (word.trim() === '') return { kind: 'blocked', reason: 'Type the word first.' };
  if (partOfSpeech === undefined) {
    return { kind: 'blocked', reason: 'Choose the part of speech first.' };
  }
  const filled = filledMeanings(lines);
  if (filled.length === 0 && !lines.some(isOffered)) {
    return { kind: 'blocked', reason: 'Type a meaning first.' };
  }
  if (
    answered?.word !== wordKey({ word, wordPointed, partOfSpeech }) ||
    lines.some((line) => isUnseen(line, partOfSpeech, answered.seen))
  ) {
    return { kind: 'possible' };
  }
  if (partOfSpeech === 'verb' && filled.some(({ preposition }) => preposition === undefined)) {
    return { kind: 'prepositionMissing' };
  }
  return { kind: 'done', outcome: answered.outcome };
}

function isUnseen(
  line: MeaningLine,
  partOfSpeech: PartOfSpeech,
  seen: MeaningsAnswered['seen'],
): boolean {
  if (isBlankMeaning(line)) return false;
  // An edit to a line off the card changes nothing the learner will study.
  if (isOffered(line) && line.onCard === 'no') return line.claude === undefined;
  return !seen.has(meaningKey(line, partOfSpeech));
}
