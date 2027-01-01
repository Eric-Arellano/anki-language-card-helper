// How Claude's answer to “Improve with Claude” improves the list of a word's meanings.
//
// Claude edits the list, and the learner chooses from it. So an answer never takes a definition out
// of the list of an entry they picked, or changes what the learner typed, added or removed. Better
// wording for what they typed waits under it. On a new word, a line Claude adds starts on the card, as
// Wiktionary's do, but for a rare sense or part of a definition the learner removed. On a saved word it
// is only offered, since the learner already chose what that card teaches. A definition that says only
// what a line of theirs does never starts on the card, and isn't offered unless they picked its entry.
// *Rejected: only offering Claude's new lines on a new word too, because a card then quietly loses half
// of a meaning that Claude split.*
// *Rejected: replacing the meanings with the answer whole, because which meanings to learn is the
// learner's choice, and Claude guesses it wrong.*
// *Rejected: swapping the learner's row for Claude's, and giving it back on unchecking, because the
// rule takes a page to explain.*

import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import {
  holdsEnglish,
  isBlankMeaning,
  isLearnersChoice,
  isOffered,
  linesOnCard,
  type MeaningLine,
  type OfferedLine,
  type OtherWording,
  offeredWording,
  type PrepositionChoice,
  type PrepositionNote,
  type Rewording,
  standsForAny,
} from '../meanings/line.ts';
import { startingMeanings } from '../meanings/rare-senses.ts';
import type { MeaningsRequest, SuggestedMeaning } from './requests.ts';

// One of Claude's meanings, with the line it is about: the learner's it came from, or a definition's.
// A meaning Claude added is about none.
type Placed = {
  suggestion: SuggestedMeaning;
  definitions: readonly string[];
  /** For one of the learner's lines, the definitions that say nothing it doesn't. */
  covers: readonly string[];
  /** Claude's wording for each definition alone, where it gave one. */
  alone: ReadonlyMap<string, string>;
  about: MeaningLine | undefined;
};

/**
 * The lines improved by Claude's answer to `asked`. They may have changed since Claude was asked, so
 * the answer applies to each line as it is now, and what Claude said of a line since gone is dropped.
 * The typed lines are all still there, in the same order. `isSaved` is whether Anki holds the word, and
 * `isEntryPicked` whether the learner asked to see the entry's definitions.
 */
export function withMeaningsImproved(
  lines: readonly MeaningLine[],
  asked: MeaningsRequest,
  suggested: readonly SuggestedMeaning[],
  { isSaved, isEntryPicked }: { isSaved: boolean; isEntryPicked: boolean },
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
      : addedLine(each, combined, { starts, isSaved });
    const from = isKept ? about : (combined.find(({ checked }) => checked) ?? about);
    return {
      line: withImageSearch(line, each, asked),
      rank,
      was: from === undefined ? lines.length : lines.indexOf(from),
      combined,
    };
  });
  const gone = new Set<MeaningLine>(improved.flatMap(({ combined }) => combined));
  const covered = used.flatMap(({ covers }) => covers);
  const untouched = lines.flatMap((line, was) => {
    if (reworked.has(line) || gone.has(line)) return [];
    const isRepeat = isOffered(line) && standsForAny(line, covered);
    const left = isRepeat ? { ...withoutCheck(line), ...checkAmong([line], false) } : line;
    if (isRepeat && !left.checked && !isEntryPicked) return [];
    const answered = isOffered(left) ? { claude: {}, ...left } : left;
    return [{ line: answered, rank: rankSkipped(answered), was }];
  });
  return inClaudesOrder([...improved, ...untouched]);
}

function place(
  suggestion: SuggestedMeaning,
  lines: readonly MeaningLine[],
  asked: MeaningsRequest,
): Placed {
  const named = suggestion.fromDefinitionIndices.flatMap(
    (index) => asked.dictionaryDefinitions[index]?.english ?? [],
  );
  const isRow = suggestion.fromRowIndex !== undefined;
  const definitions = isRow ? [] : named;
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
    covers: isRow ? named : [],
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
  placed: Placed,
  combined: readonly OfferedLine[],
  starts: boolean,
): MeaningLine {
  const { suggestion, alone } = placed;
  const preposition = line.preposition ?? suggestion.preposition;
  const note = noteOn(preposition, suggestion) ?? line.claude?.note;
  const claude = { ...line.claude, ...(note && { note }) };
  if (!hasWiktionarysWording(line)) {
    const rewording = rewordingOf(line, placed);
    return {
      ...line,
      ...(preposition && { preposition }),
      claude,
      ...(rewording && { rewording }),
    };
  }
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

// In place of any from an earlier answer. Its wordings are those Claude was asked about or gave, so that
// it isn't used for a line the learner edited while Claude answered.
function withImageSearch<Line extends MeaningLine>(
  line: Line,
  { suggestion, definitions }: Placed,
  asked: MeaningsRequest,
): Line {
  const { imageSearch: _, ...claude } = line.claude ?? {};
  const { english, rewording, fromRowIndex, imageSearch } = suggestion;
  if (!imageSearch?.replacesEnglish) return { ...line, claude };
  const row = fromRowIndex === undefined ? undefined : asked.meanings[fromRowIndex]?.english;
  const wordings = [english, rewording, row, ...definitions].filter(
    (wording) => wording !== undefined,
  );
  return {
    ...line,
    claude: {
      ...claude,
      imageSearch: { phrase: imageSearch.phrase, wordings: [...new Set(wordings)] },
    },
  };
}

// None for wording that is Claude's or Wiktionary's, or that the learner has beside the line.
function rewordingOf(line: MeaningLine, { suggestion, alone }: Placed): Rewording | undefined {
  const claudes =
    suggestion.fromRowIndex === undefined
      ? wordingOfTyped(line, suggestion, alone)
      : suggestion.rewording;
  const isGiven = [
    isOffered(line) ? offeredWording(line) : undefined,
    line.rewording?.claudes,
  ].some((wording) => wording !== undefined && holdsEnglish(line, wording));
  if (claudes === undefined || isGiven) return undefined;
  const known = [
    line.english,
    line.otherWording?.english,
    line.rewording?.claudes,
    line.rewording?.learners,
  ];
  return known.some((english) => english !== undefined && holdsEnglish({ english }, claudes))
    ? undefined
    : { claudes };
}

// A typed line that holds a definition word for word is asked about as that definition. One edited
// since is left alone.
function wordingOfTyped(
  line: MeaningLine,
  { english }: SuggestedMeaning,
  alone: Placed['alone'],
): string | undefined {
  if (isOffered(line)) return undefined;
  return [...alone].find(([definition]) => holdsEnglish(line, definition))?.[1] ?? english;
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
// its preposition. One that only started checked goes off the card unless it still `starts`, which a
// rare sense doesn't, nor one that a line of the learner's covers.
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
  { starts, isSaved }: { starts: boolean; isSaved: boolean },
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
    ...(combined.length === 0 && starts && !isOfUnchecked && !isSaved
      ? STARTS_CHECKED
      : checkAmong(combined, starts)),
    claude: {
      english,
      ...(note && { note }),
      ...(drawnFrom.length === 0 && about !== undefined && { splitFrom: about.english }),
    },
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
