// What “Improve with Claude” asks about a word's meanings, and how the answer improves the list.
//
// Claude edits the list, and the learner chooses from it. So an answer never takes a definition out
// of the list, or changes what the learner typed, checked or unchecked. A line Claude adds starts
// checked, as Wiktionary's do, but for a rare sense or part of a definition the learner unchecked.
// *Rejected: leaving Claude's new lines unchecked, because a card then quietly loses half of a
// meaning that Claude split.*
// *Rejected: replacing the meanings with the answer whole, because which meanings to learn is the
// learner's choice, and Claude guesses it wrong.*
// *Rejected: swapping the learner's row for Claude's, and giving it back on unchecking, because the
// rule takes a page to explain.*

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/normalize.ts';
import { filledMeanings } from '../meanings/filled.ts';
import {
  holdsEnglish,
  isBlankMeaning,
  isLearnersChoice,
  isOffered,
  linesOnCard,
  type MeaningLine,
  type OfferedLine,
  type OtherWording,
  type PrepositionChoice,
  type PrepositionNote,
} from '../meanings/line.ts';
import { startingMeanings } from '../meanings/rare-senses.ts';
import type { DefinitionAsked, MeaningsRequest, SuggestedMeaning } from './requests.ts';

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

// One of Claude's meanings, with the line it is about: the learner's it came from, or a definition's.
// A meaning Claude added is about none.
type Placed = {
  suggestion: SuggestedMeaning;
  definitions: readonly string[];
  /** Claude's wording for each definition alone, where it gave one. */
  alone: ReadonlyMap<string, string>;
  about: MeaningLine | undefined;
};

/**
 * The lines improved by Claude's answer to `asked`. They may have changed since Claude was asked, so
 * the answer applies to each line as it is now, and what Claude said of a line since gone is dropped.
 * The typed lines are all still there, in the same order.
 */
export function withMeaningsImproved(
  lines: readonly MeaningLine[],
  asked: MeaningsRequest,
  suggested: readonly SuggestedMeaning[],
): MeaningLine[] {
  const placed = suggested.map((suggestion) => place(suggestion, lines, asked));
  const used = placed.filter((each) => isUsed(each, placed, lines));
  const reworked = new Set(used.map(({ about }) => about));
  const starting = startingMeanings(suggested.map(({ english }) => english));
  const improved = used.map((each, rank) => {
    const { about, suggestion } = each;
    const isKept = about !== undefined && keptOn(about, used) === each;
    const combined = lines.filter(
      (line): line is OfferedLine =>
        !reworked.has(line) && combinesInto(line, each, isKept ? about : undefined),
    );
    const starts = starting.has(suggestion.english);
    const line = isKept
      ? improvedLine(about, each, combined, starts)
      : addedLine(each, combined, starts);
    const from = isKept ? about : (combined.find(({ checked }) => checked) ?? about);
    return { line, rank, was: from === undefined ? lines.length : lines.indexOf(from), combined };
  });
  const gone = new Set<MeaningLine>(improved.flatMap(({ combined }) => combined));
  const untouched = lines.flatMap((line, was) =>
    reworked.has(line) || gone.has(line)
      ? []
      : [{ line: isOffered(line) ? { claude: {}, ...line } : line, rank: rankSkipped(line), was }],
  );
  return inClaudesOrder([...improved, ...untouched]);
}

function place(
  suggestion: SuggestedMeaning,
  lines: readonly MeaningLine[],
  asked: MeaningsRequest,
): Placed {
  const definitions = suggestion.fromDefinitionIndices.flatMap(
    (index) => asked.dictionaryDefinitions[index]?.english ?? [],
  );
  const drawnFrom = lines.filter(
    (line) => line.claude === undefined && standsForAny(line, definitions),
  );
  const alone = (suggestion.separately ?? []).flatMap(({ definitionIndex, english }) => {
    const definition = asked.dictionaryDefinitions[definitionIndex]?.english;
    return definition === undefined ? [] : [[definition, english] as const];
  });
  return {
    suggestion,
    definitions,
    alone: new Map(alone),
    about:
      lineAsked(lines, asked, suggestion.fromRowIndex) ?? linesOnCard(drawnFrom)[0] ?? drawnFrom[0],
  };
}

// The line a row of the request was sent from, while it still reads the same. Lines that share their
// English are told apart by their order, and by nothing once one of them is gone.
function lineAsked(
  lines: readonly MeaningLine[],
  asked: MeaningsRequest,
  index: number | undefined,
): MeaningLine | undefined {
  const row = index === undefined ? undefined : asked.meanings[index];
  if (row === undefined) return undefined;
  const alikeNow = linesOnCard(lines).filter((line) => holdsEnglish(line, row.english));
  const alikeAsked = asked.meanings.filter((other) => holdsEnglish(other, row.english));
  return alikeNow.length === alikeAsked.length ? alikeNow[alikeAsked.indexOf(row)] : undefined;
}

// A typed line stands for a definition it holds word for word, which the list doesn't offer again.
function standsForAny(line: MeaningLine, definitions: readonly string[]): boolean {
  return isOffered(line)
    ? definitions.some((definition) => line.definitions.includes(definition))
    : holdsAny(line, definitions);
}

function holdsAny(line: MeaningLine, definitions: readonly string[]): boolean {
  return definitions.some((definition) => holdsEnglish(line, definition));
}

function isUsed(each: Placed, placed: readonly Placed[], lines: readonly MeaningLine[]): boolean {
  const { suggestion, definitions, about } = each;
  if (about === undefined) {
    // One about a line or a definition was meant for a line since edited, or improved before.
    const isAdded = suggestion.fromRowIndex === undefined && definitions.length === 0;
    return isAdded && !isListed(suggestion, lines);
  }
  if (keptOn(about, placed) === each) return true;
  // A line Claude already answered about has had its other meanings offered.
  return about.claude === undefined && !isListed(suggestion, lines);
}

function isListed(suggestion: SuggestedMeaning, lines: readonly MeaningLine[]): boolean {
  return lines.some(
    (line) =>
      line.key === addedKey(suggestion) ||
      ([line, line.otherWording].some(
        (wording) => wording !== undefined && holdsEnglish(wording, suggestion.english),
      ) &&
        takesSamePreposition(line, suggestion)),
  );
}

// A meaning with none suggested isn't a verb's, whose line may still hold one from when it was.
function takesSamePreposition(line: MeaningLine, suggestion: SuggestedMeaning): boolean {
  return suggestion.preposition === undefined || line.preposition === suggestion.preposition;
}

// Of Claude's meanings for one line, the one the line itself becomes. The others go beside it.
function keptOn(line: MeaningLine, placed: readonly Placed[]): Placed | undefined {
  const parts = placed.filter(({ about }) => about === line);
  return (
    parts.find(({ suggestion }) => takesSamePreposition(line, suggestion)) ??
    parts.find(({ suggestion }) => holdsEnglish(line, suggestion.english)) ??
    parts[0]
  );
}

function hasWiktionarysWording(line: MeaningLine): line is OfferedLine {
  const [definition] = line.definitions ?? [];
  return line.claude === undefined && definition !== undefined && holdsEnglish(line, definition);
}

// Whether `line`, which none of Claude's meanings is about, is part of the one placed on `kept`, or
// on a new line. Only definitions with one preposition combine, and none the learner edited.
function combinesInto(
  line: MeaningLine,
  { suggestion, definitions }: Placed,
  kept: MeaningLine | undefined,
): boolean {
  function fits(other: MeaningLine): boolean {
    return other.preposition === undefined || takesSamePreposition(other, suggestion);
  }
  return (
    hasWiktionarysWording(line) &&
    standsForAny(line, definitions) &&
    fits(line) &&
    (kept === undefined || (hasWiktionarysWording(kept) && fits(kept)))
  );
}

function improvedLine(
  line: MeaningLine,
  { suggestion, alone }: Placed,
  combined: readonly OfferedLine[],
  starts: boolean,
): MeaningLine {
  const preposition = line.preposition ?? suggestion.preposition;
  const note = noteOn(preposition, suggestion) ?? line.claude?.note;
  const claude = { ...line.claude, ...(note && { note }) };
  if (!hasWiktionarysWording(line)) return { ...line, ...(preposition && { preposition }), claude };
  const { english } = suggestion;
  const definitions = [...line.definitions, ...combined.flatMap((other) => other.definitions)];
  return {
    ...withoutCheck(line),
    ...checkAmong([line, ...combined], starts),
    english,
    ...(preposition && { preposition }),
    definitions,
    claude: { ...claude, english },
    ...wiktionarysWording(definitions, english),
    ...partsOf(line.key, definitions, alone),
  };
}

type Check = Pick<OfferedLine, 'checked' | 'startedChecked'>;

function withoutCheck({
  checked: _,
  startedChecked: __,
  ...line
}: OfferedLine): Omit<OfferedLine, keyof Check> {
  return line;
}

const UNCHECKED: Check = { checked: false };
const STARTS_CHECKED: Check = { checked: true, startedChecked: true };

// For a line in place of `lines`, which stays checked if the learner checked one of them or chose
// its preposition. One that only started checked goes off the card once Claude labels it rare.
function checkAmong(lines: readonly OfferedLine[], starts: boolean): Check {
  const checked = lines.filter((line) => line.checked);
  if (checked.some(isLearnersChoice)) return { checked: true };
  if (checked.some(({ preposition }) => preposition !== undefined)) return STARTS_CHECKED;
  return checked.length > 0 && starts ? STARTS_CHECKED : UNCHECKED;
}

// None for a line that combines definitions, since no one of them says all it does.
function wiktionarysWording(
  [only, ...others]: readonly string[],
  claudes: string,
): { otherWording?: OtherWording } {
  if (only === undefined || others.length > 0 || isSamePointedText(only, claudes)) return {};
  return { otherWording: { source: 'wiktionary', english: only } };
}

// A line for each definition that the line `key` combines. The keys are its own, since a definition can
// also have a line elsewhere in the list.
function partsOf(
  key: string,
  definitions: readonly string[],
  alone: ReadonlyMap<string, string>,
): Pick<OfferedLine, 'parts'> {
  if (definitions.length < 2) return {};
  const parts = definitions.map((definition): OfferedLine => {
    const english = alone.get(definition) ?? definition;
    return {
      english,
      key: `${key} ${definition}`,
      definitions: [definition],
      checked: false,
      claude: { english },
      ...wiktionarysWording([definition], english),
    };
  });
  return { parts };
}

function addedLine(
  { suggestion, definitions, alone, about }: Placed,
  combined: readonly OfferedLine[],
  starts: boolean,
): OfferedLine {
  const { english, preposition } = suggestion;
  const key = addedKey(suggestion);
  const isOfUnchecked = about?.checked === false;
  const note = noteOn(preposition, suggestion);
  // A definition that keeps a line of its own isn't this one's.
  const covered = [about, ...combined].flatMap((line) => line?.definitions ?? []);
  const drawnFrom = definitions.filter((definition) => covered.includes(definition));
  return {
    english,
    ...(preposition && { preposition }),
    key,
    definitions: drawnFrom,
    ...(combined.length === 0 && starts && !isOfUnchecked
      ? STARTS_CHECKED
      : checkAmong(combined, starts)),
    claude: { english, ...(note && { note }) },
    ...wiktionarysWording(drawnFrom, english),
    ...partsOf(key, drawnFrom, alone),
  };
}

// No definition is a key of this shape, since none ends in a bare preposition or in this word.
function addedKey({ english, preposition }: SuggestedMeaning): string {
  return `${english} ${preposition ?? 'added'}`;
}

function noteOn(
  preposition: PrepositionChoice | undefined,
  suggestion: SuggestedMeaning,
): PrepositionNote | undefined {
  if (preposition === undefined || suggestion.preposition === undefined) return undefined;
  const agrees = preposition === suggestion.preposition;
  if (agrees && suggestion.note === undefined) return undefined;
  return {
    preposition,
    ...(!agrees && { instead: suggestion.preposition }),
    ...(suggestion.note !== undefined && { text: suggestion.note }),
  };
}

type Ranked = { line: MeaningLine; rank: number; was: number };

// The meanings the learner chose go first and a blank row last.
function rankSkipped(line: MeaningLine): number {
  if (!isLearnersChoice(line)) return Number.MAX_SAFE_INTEGER - 1;
  return isBlankMeaning(line) ? Number.MAX_SAFE_INTEGER : -1;
}

// Everyday meanings first, as Claude lists them, but the learner's choices keep their own order among
// the places they take.
function inClaudesOrder(ranked: readonly Ranked[]): MeaningLine[] {
  const ordered = ranked.toSorted((a, b) => a.rank - b.rank).map(({ line }) => line);
  const chosen = ranked
    .toSorted((a, b) => a.was - b.was)
    .map(({ line }) => line)
    .filter(isLearnersChoice);
  const places = ordered.filter(isLearnersChoice);
  return ordered.map((line) => chosen[places.indexOf(line)] ?? line);
}
