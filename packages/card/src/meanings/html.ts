// `Meanings` holds one meaning alone, or several numbered one a line, joined by `<br>`:
//
//   1. friend<br>2. companion
//
// A verb's meaning ends in the preposition it takes, drawn as a pill the card's Styling quizzes on
// the Writing front, or in an empty marker for one that takes none:
//
//   1. to keep <span class="prep"><bdi lang="he">אֶת</bdi></span><br>2. to go<span class="no-prep"></span>
//
// Last come the deck's other words for the meaning, if it names any:
//
//   car<span class="other-words"><span class="plain"> (also </span><bdi lang="he">אוֹטוֹ</bdi><span class="plain">)</span></span>
//
// The Styling puts them on a line of their own, after “not” on the Writing front and “also” elsewhere.
// It hides the plain text, which is for where it doesn't reach, such as Anki's Browse list.
// *Rejected: after a comma, because a meaning's own commas make “not אוֹטוֹ” read as one more synonym.*
//
// The names are written on each save and never edited, so `meaningsFromHtml` leaves them out.
//
// The empty marker shows nothing on any card. It is there so a None the learner chose reads back as
// None, where a line with neither, like any verb saved before prepositions were per meaning, reads
// back unchosen.
// *Rejected: telling None from unchosen by what else the note holds, because a verb saved before
// this can look exactly like one whose meanings all take none.*
// *Rejected: a separate field for prepositions, because it parts each one from its meaning.*
// *Rejected: parentheses, because Meanings already use them for English notes ("(computing) to
// save"), so a preposition in them is easy to skim past.*

import {
  ankiFieldHtmlToText,
  splitAtLineBreaks,
  textToAnkiFieldHtml,
} from '@anki-hebrew/anki/html.ts';
import {
  GOVERNED_PREPOSITIONS,
  type GovernedPreposition,
  POINTED_PREPOSITIONS,
} from '@anki-hebrew/hebrew/preposition.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import type { Lines } from './filled.ts';
import type { Meaning, PrepositionChoice } from './line.ts';
import { NO_OTHER_WORDS, type OtherWords } from './other-words.ts';

const NO_PREP_MARKER = '<span class="no-prep"></span>';

function prepositionHtml(preposition: PrepositionChoice | undefined): string {
  if (preposition === undefined) return '';
  if (preposition === 'none') return NO_PREP_MARKER;
  return ` <span class="prep"><bdi lang="he">${POINTED_PREPOSITIONS[preposition]}</bdi></span>`;
}

// “or” reads right after both “also” and “not”.
const orList = new Intl.ListFormat('en', { type: 'disjunction' });

function otherWordsHtml(words: readonly string[]): string {
  if (words.length === 0) return '';
  const list = orList
    .formatToParts(words)
    .map(({ type, value }) =>
      type === 'element' ? `<bdi lang="he">${textToAnkiFieldHtml(value)}</bdi>` : value,
    )
    .join('');
  return `<span class="other-words"><span class="plain"> (also </span>${list}<span class="plain">)</span></span>`;
}

export function meaningsToAnkiFieldHtml(
  meanings: Lines<Meaning>,
  otherWords: OtherWords = NO_OTHER_WORDS,
): string {
  const lines = meanings.map(({ english, preposition }) =>
    [
      textToAnkiFieldHtml(english),
      prepositionHtml(preposition),
      otherWordsHtml(otherWords.get(english) ?? []),
    ].join(''),
  );
  if (lines.length === 1) return lines.join('');
  return lines.map((line, index) => `${index + 1}. ${line}`).join('<br>');
}

const PILL = /\s*<span class="prep"><bdi lang="he">([^<]*)<\/bdi><\/span>\s*$/;
const NO_PREP = /<span class="no-prep"><\/span>\s*$/;
const OTHER_WORDS = /<span class="other-words">.*<\/span>\s*$/;
const NAMED_WORD = /<bdi lang="he">([^<]*)<\/bdi>/g;

function pointedPreposition(pointed: string): GovernedPreposition | undefined {
  return GOVERNED_PREPOSITIONS.find((preposition) =>
    isSamePointedText(POINTED_PREPOSITIONS[preposition], pointed),
  );
}

// A pill holding a preposition no chip offers stays in the English, so the learner sees it.
function meaningFromHtml(html: string): Meaning {
  if (NO_PREP.test(html)) {
    return { english: ankiFieldHtmlToText(html.replace(NO_PREP, '')), preposition: 'none' };
  }
  const pill = PILL.exec(html);
  const preposition = pill?.[1] === undefined ? undefined : pointedPreposition(pill[1]);
  if (preposition === undefined) return { english: ankiFieldHtmlToText(html) };
  return { english: ankiFieldHtmlToText(html.replace(PILL, '')), preposition };
}

type Line = { meaning: Meaning; otherWords: readonly string[] };

// Names that someone edited in Anki stay in the English too, since a save would write over them.
function lineFromHtml(html: string): Line {
  const written = OTHER_WORDS.exec(html)?.[0].trim() ?? '';
  const otherWords = [...written.matchAll(NAMED_WORD)].map(([, word]) =>
    ankiFieldHtmlToText(word ?? ''),
  );
  if (otherWordsHtml(otherWords).normalize('NFC') !== written.normalize('NFC')) {
    return { meaning: meaningFromHtml(html), otherWords: [] };
  }
  return { meaning: meaningFromHtml(html.replace(OTHER_WORDS, '')), otherWords };
}

// Without the numbers composition adds.
function linesFromHtml(html: string): Line[] {
  const lines = splitAtLineBreaks(html)
    .map(lineFromHtml)
    .filter(({ meaning }) => meaning.english !== '');
  // Only a list numbered from 1 is one composition wrote, so a meaning like `1. Kings` stays.
  const numbered =
    lines.length > 1 &&
    lines.every(({ meaning }, index) => meaning.english.startsWith(`${index + 1}. `));
  if (!numbered) return lines;
  return lines.map(({ meaning, otherWords }) => ({
    meaning: { ...meaning, english: meaning.english.replace(/^\d+\. /, '') },
    otherWords,
  }));
}

/** Each meaning in a `Meanings` field, without the deck's other words that it names. */
export function meaningsFromHtml(html: string): Meaning[] {
  return linesFromHtml(html).map(({ meaning }) => meaning);
}

/** A `Meanings` field that says where a meaning takes no preposition, which its cards don't show. */
export function withNoPrepositionShown(html: string): string {
  return html.replaceAll(NO_PREP_MARKER, ' (no preposition)');
}

/** The deck's other words that a `Meanings` field names. */
export function otherWordsFromHtml(html: string): OtherWords {
  return new Map(
    linesFromHtml(html)
      .filter(({ otherWords }) => otherWords.length > 0)
      .map(({ meaning, otherWords }) => [meaning.english, otherWords]),
  );
}

/**
 * A `Meanings` field naming `otherWords` in place of the words it names now, or `undefined` if it isn't
 * exactly as `meaningsToAnkiFieldHtml` writes it, such as once someone made a word bold in Anki.
 */
export function replaceOtherWords(html: string, otherWords: OtherWords): string | undefined {
  const [first, ...rest] = meaningsFromHtml(html);
  if (first === undefined) return undefined;
  const meanings: Lines<Meaning> = [first, ...rest];
  const written = meaningsToAnkiFieldHtml(meanings, otherWordsFromHtml(html));
  if (written.normalize('NFC') !== html.normalize('NFC')) return undefined;
  return meaningsToAnkiFieldHtml(meanings, otherWords);
}
