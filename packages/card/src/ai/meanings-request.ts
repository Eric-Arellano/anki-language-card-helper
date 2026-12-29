// What “Improve with Claude” asks about a word's meanings, and whether an answer still fits the word.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { filledMeanings } from '../meanings/filled.ts';
import {
  holdsAny,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type MeaningLine,
  standsForAny,
} from '../meanings/line.ts';
import type { DefinitionAsked, MeaningsRequest } from './requests.ts';

/**
 * Whether Claude has something to do for `lines`: a definition it hasn't been asked about or, for a
 * verb, a meaning on the card with no preposition.
 */
export function canImproveMeanings(
  lines: readonly MeaningLine[],
  partOfSpeech: PartOfSpeech,
): boolean {
  return (
    lines.some((line) => isOffered(line) && line.claude === undefined) ||
    (partOfSpeech === 'verb' &&
      filledMeanings(lines).some(({ preposition }) => preposition === undefined))
  );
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
