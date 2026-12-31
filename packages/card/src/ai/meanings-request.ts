// What “Improve with Claude” asks about a word's meanings, and whether an answer still fits the word.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { filledMeanings } from '../meanings/filled.ts';
import {
  holdsAny,
  holdsEnglish,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type Meaning,
  type MeaningLine,
  offeredWording,
  standsForAny,
} from '../meanings/line.ts';
import type { DefinitionAsked, MeaningsRequest } from './requests.ts';

/**
 * What Claude last answered about: the word, and every wording of a meaning that Claude has seen or
 * offered, with its preposition.
 */
export type MeaningsAnswered = { word: string; seen: ReadonlySet<string> };

type WordAsked = Pick<MeaningsRequest, 'word' | 'pointed' | 'partOfSpeech'>;

/** What Claude's answer to `asked` covers, once it has improved the list into `lines`. */
export function meaningsAnswered(
  asked: MeaningsRequest,
  lines: readonly MeaningLine[],
): MeaningsAnswered {
  const answered = lines.filter((line) => line.claude !== undefined);
  return {
    word: wordKey(asked),
    seen: new Set([
      ...asked.meanings.map((meaning) => seenKey(meaning, asked.partOfSpeech)),
      ...answered.flatMap((line) => {
        const prepositions = [line.preposition, line.claude?.note?.instead];
        const wordings = isEditedSince(asked, line) ? otherWordingsOf(line) : wordingsOf(line);
        return wordings.flatMap((english) =>
          prepositions.map((preposition) =>
            seenKey({ english, ...(preposition && { preposition }) }, asked.partOfSpeech),
          ),
        );
      }),
    ]),
  };
}

function wordKey({ word, pointed, partOfSpeech }: WordAsked): string {
  return JSON.stringify([word.trim(), pointed.trim(), partOfSpeech]);
}

function seenKey({ english, preposition }: Meaning, partOfSpeech: PartOfSpeech): string {
  return JSON.stringify([
    english.trim().normalize('NFC'),
    partOfSpeech === 'verb' ? (preposition ?? null) : null,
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
  otherWording,
  rewording,
  parts = [],
  combinedAs,
}: MeaningLine): string[] {
  return [
    ...(otherWording === undefined ? [] : [otherWording.english]),
    ...(rewording === undefined ? [] : [rewording.claudes]),
    ...(rewording?.learners === undefined ? [] : [rewording.learners]),
    ...[...parts, ...(combinedAs === undefined ? [] : [combinedAs])].flatMap(wordingsOf),
  ];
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
  | { kind: 'done' }
  // `reason` tells the learner why there is nothing to ask for.
  | { kind: 'blocked'; reason: string };

export function meaningsImprovement({
  word,
  pointed,
  partOfSpeech,
  meanings: lines,
  answered,
}: {
  word: string;
  pointed: string;
  partOfSpeech: PartOfSpeech | undefined;
  meanings: readonly MeaningLine[];
  answered: MeaningsAnswered | undefined;
}): MeaningsImprovement {
  if (word.trim() === '') return { kind: 'blocked', reason: 'Type the word first.' };
  if (partOfSpeech === undefined) {
    return { kind: 'blocked', reason: 'Choose the part of speech first.' };
  }
  if (filledMeanings(lines).length === 0 && !lines.some(isOffered)) {
    return { kind: 'blocked', reason: 'Type a meaning first.' };
  }
  const isDone =
    answered?.word === wordKey({ word, pointed, partOfSpeech }) &&
    !lacksPreposition(partOfSpeech, lines) &&
    !lines.some((line) => isUnseen(line, partOfSpeech, answered.seen));
  return { kind: isDone ? 'done' : 'possible' };
}

/** Whether a meaning on a verb's card has no preposition chosen, nor None. */
export function lacksPreposition(
  partOfSpeech: PartOfSpeech,
  lines: readonly MeaningLine[],
): boolean {
  return (
    partOfSpeech === 'verb' &&
    filledMeanings(lines).some(({ preposition }) => preposition === undefined)
  );
}

function isUnseen(
  line: MeaningLine,
  partOfSpeech: PartOfSpeech,
  seen: MeaningsAnswered['seen'],
): boolean {
  if (isBlankMeaning(line)) return false;
  // An edit to a line off the card changes nothing the learner will study.
  if (isOffered(line) && !line.checked) return line.claude === undefined;
  return !seen.has(seenKey(line, partOfSpeech));
}

export function meaningsRequest(
  {
    partOfSpeech,
    word,
    pointed,
    meanings: lines,
  }: {
    partOfSpeech: PartOfSpeech;
    word: string;
    pointed: string;
    meanings: readonly MeaningLine[];
  },
  pickedEntry: DictionaryCandidate | undefined,
): MeaningsRequest {
  const isVerb = partOfSpeech === 'verb';
  // A line keeps the preposition chosen while the word was a verb, which Claude would only puzzle at.
  const meanings = isVerb ? lines : lines.map(({ preposition: _, ...line }) => line);
  // Every definition the editor lists, whatever the entry's part of speech.
  const definitions = pickedEntry?.definitions ?? [];
  const worded = linesOnCard(meanings).filter(
    (line) => !isBlankMeaning(line) && (line.claude !== undefined || !holdsAny(line, definitions)),
  );
  const unanswered = meanings.filter((line) => line.claude === undefined && !worded.includes(line));
  return {
    partOfSpeech,
    word: word.trim(),
    pointed: pointed.trim(),
    meanings: filledMeanings(worded),
    dictionaryDefinitions: definitions.map((definition) => definitionAsked(definition, unanswered)),
    dictionaryPrepositions:
      isVerb && pickedEntry?.partOfSpeech === 'verb' ? pickedEntry.verb.prepositions : [],
  };
}

function definitionAsked(english: string, unanswered: readonly MeaningLine[]): DefinitionAsked {
  const line = unanswered.find((each) => standsForAny(each, [english]));
  if (line === undefined) return { english, isCovered: true };
  const { preposition } = line;
  return { english, isCovered: false, ...(preposition && { preposition }) };
}

/** Whether an answer to `asked` still fits, the word and its picked entry being the same. */
export function isAboutSameWord(asked: MeaningsRequest, now: MeaningsRequest): boolean {
  return (
    asked.word === now.word &&
    asked.partOfSpeech === now.partOfSpeech &&
    JSON.stringify(definitionsIn(asked)) === JSON.stringify(definitionsIn(now))
  );
}

function definitionsIn({ dictionaryDefinitions }: MeaningsRequest): string[] {
  return dictionaryDefinitions.map(({ english }) => english);
}
