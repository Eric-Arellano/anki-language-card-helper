// Drafts the hint on the front of a Reading card, which says which of the words with that spelling
// it asks for. The card asks for the English, so the hint says what the word is not.
//
// *Rejected: a Hebrew sentence with a blank for the word, because one that a beginner can read often
// gives the answer away, like “The car needs ___” for `דלק`, “fuel”.*
// *Rejected: having Claude leave out the readings that few learners meet, because that could change the
// hint of only 4% of everyday words, and for some words Claude left out different ones each time. A
// reading too many costs a few words to read, but one too few leaves the card with two right answers.
// So the learner leaves them out, by unchecking them.*

import { sensesAsWritten } from '@anki-hebrew/dictionary/senses.ts';
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { Homograph, HomographSearch } from './homographs.ts';

// What `Reading hint` holds for a word whose learner chose to show no hint, where a blank field means
// that nobody has chosen yet. Anki counts it as filled, so the Styling hides the hint's line.
// *Rejected: a tag, because the add-on would have to learn to write and remove one.*
// *Rejected: `<div></div>`, which Anki counts as blank, because nobody could tell what it means.*
export const NO_READING_HINT = '<span class="no-hint"></span>';

export function isNoReadingHint(html: string): boolean {
  return html.trim() === NO_READING_HINT;
}

// Long enough for nearly every sense, and short enough to read at a glance on a phone.
const MAX_QUOTE_LENGTH = 30;

// Any other part of speech goes unnamed: Wiktionary's particles and interjections have no name that
// a learner would use, and “not “mouth”” tells `פה`, “here”, apart better than “an adverb” does.
const NAMES: Partial<Record<PartOfSpeech, string>> = {
  noun: 'a noun',
  verb: 'a verb',
  adjective: 'an adjective',
};

/** What one checkbox keeps in the hint or leaves out: all the readings that it rules out in the same words. */
// *Rejected: a checkbox for each reading, because “a noun, not a verb” rules out two verbs at once, so
// unchecking one would change nothing.*
export type ReadingHintPart = {
  readings: readonly Homograph[];
  says:
    | { kind: 'partOfSpeech'; own: string; others: readonly string[] }
    | { kind: 'quote'; quote: string };
};

/** The parts of a hint for a word that is a `partOfSpeech`. None when its spelling has no other reading. */
// *Rejected: always quoting the English, because a noun and a verb spelled alike often share a root,
// so `גשר`, “bridge”, would say “not “to construct a bridge””.*
export function readingHintParts(
  partOfSpeech: PartOfSpeech,
  { ownPartsOfSpeech, homographs }: HomographSearch,
): ReadingHintPart[] {
  const own = NAMES[partOfSpeech];
  // Saying “a noun” rules out no adjective when the word itself is both.
  function nameRuledOut(other: Homograph): string | undefined {
    return other.partOfSpeech === partOfSpeech || ownPartsOfSpeech.includes(other.partOfSpeech)
      ? undefined
      : NAMES[other.partOfSpeech];
  }
  function whatItSays(other: Homograph): ReadingHintPart['says'] {
    return own !== undefined && nameRuledOut(other) !== undefined
      ? {
          kind: 'partOfSpeech',
          own,
          others: [...new Set(homographs.flatMap((each) => nameRuledOut(each) ?? []))],
        }
      : { kind: 'quote', quote: quoteFrom(other.definitions) };
  }

  const said = homographs.map((reading) => {
    const says = whatItSays(reading);
    return { reading, says, key: says.kind === 'quote' ? `“${says.quote}”` : says.kind };
  });
  return said
    .filter(({ key }, index) => said.findIndex((other) => other.key === key) === index)
    .map(({ key, says }) => ({
      readings: said.filter((other) => other.key === key).map(({ reading }) => reading),
      says,
    }));
}

/**
 * What to say on the card to rule out `parts`, like “a noun, not “barber” or “border””. It is
 * `NO_READING_HINT` for no parts.
 */
export function writeReadingHint(parts: readonly ReadingHintPart[]): string {
  if (parts.length === 0) return NO_READING_HINT;
  const said = parts.map(({ says }) => says);
  const quotes = said.flatMap((says) => (says.kind === 'quote' ? [`“${says.quote}”`] : []));
  const ruledOut = said.find((says) => says.kind === 'partOfSpeech');
  if (ruledOut === undefined) return `not ${listWithOr(quotes)}`;
  // The word's own part of speech already rules out the others, so a quote leaves them unsaid.
  return `${ruledOut.own}, not ${listWithOr(quotes.length === 0 ? ruledOut.others : quotes)}`;
}

/** Which of `parts` the app wrote `hint` from, or `undefined` when someone else wrote it. */
// Every combination of parts gives a different hint. No word in Wiktionary has more than five.
export function partsInReadingHint(
  hint: string,
  parts: readonly ReadingHintPart[],
): readonly ReadingHintPart[] | undefined {
  const combinations = parts.reduce<ReadingHintPart[][]>(
    (shorter, part) => shorter.flatMap((each) => [each, [...each, part]]),
    [[]],
  );
  return combinations.find((each) => writeReadingHint(each) === hint);
}

// The first sense of a definition, since a later one can be cut from the middle of a sentence:
// “an accumulated fund for a pension or retirement, or in case of a lay-off”.
function quoteFrom(definitions: readonly string[]): string {
  const senses = definitions.map(sensesAsWritten);
  const firsts = senses.flatMap((each) => each.slice(0, 1));
  const short = firsts.find(
    (sense) => sense.length <= MAX_QUOTE_LENGTH && !hasHebrewLetters(sense),
  );
  const readable = [...firsts, ...senses.flat()].find((sense) => !hasHebrewLetters(sense));
  return short ?? readable ?? firsts[0] ?? definitions.join('; ');
}

function listWithOr(items: readonly string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;
}
