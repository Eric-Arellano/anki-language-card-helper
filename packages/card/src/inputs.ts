import type { PartOfSpeech, PlainPartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { hasInfinitive } from '@anki-hebrew/hebrew/binyan.ts';
import { hasHebrewLetters, isEnglish } from '@anki-hebrew/hebrew/letters.ts';
import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import {
  completeMeanings,
  completeVerbMeanings,
  filledMeanings,
  type Meanings,
  type VerbMeanings,
} from './meanings/filled.ts';
import { blankMeaning, type MeaningLine } from './meanings/line.ts';
import { type AdjectiveInputs, emptyAdjectiveInputs } from './parts-of-speech/adjective.ts';
import {
  completeNoun,
  emptyNounDraft,
  missingNounInputs,
  type NounDraft,
  type NounInputs,
} from './parts-of-speech/noun.ts';
import {
  completeVerb,
  emptyVerbDraft,
  missingVerbInputs,
  type VerbDraft,
  type VerbInputs,
} from './parts-of-speech/verb.ts';

// The pointed word may be blank, as for slang that Wiktionary lacks. In a draft, `word` may still be the
// English that the human typed to look a Hebrew word up by.
type WordInputs = { word: string; wordPointed: string };

// As `formatRoot` writes it, or blank.
type Root = string;

export type CardInputs = WordInputs &
  (
    | { partOfSpeech: 'noun'; meanings: Meanings; root: Root; noun: NounInputs }
    | { partOfSpeech: 'verb'; meanings: VerbMeanings; root: Root; verb: VerbInputs }
    | { partOfSpeech: 'adjective'; meanings: Meanings; root: Root; adjective: AdjectiveInputs }
    | { partOfSpeech: PlainPartOfSpeech; meanings: Meanings }
  );

// The inputs as the editor holds them while the human types: the part of speech starts unchosen,
// so the editor never guesses it. Each part of speech keeps its inputs under its own key while
// another is chosen, so switching back loses nothing. A meaning may be blank, or a definition
// off the card, and the root is as the human typed it.
export type CardInputsDraft = WordInputs & {
  meanings: MeaningLine[];
  partOfSpeech: PartOfSpeech | undefined;
  root: string;
  noun: NounDraft;
  verb: VerbDraft;
  adjective: AdjectiveInputs;
};

export function emptyInputsDraft(): CardInputsDraft {
  return {
    word: '',
    wordPointed: '',
    meanings: [blankMeaning()],
    partOfSpeech: undefined,
    root: '',
    noun: emptyNounDraft(),
    verb: emptyVerbDraft(),
    adjective: emptyAdjectiveInputs(),
  };
}

export type RequiredInput =
  | keyof WordInputs
  | 'meanings'
  | 'partOfSpeech'
  | 'gender'
  | 'pastUnpointed'
  | 'binyan'
  | 'root';

/** How the editor's messages name each required input, before a part of speech names the word's. */
export const INPUT_NAMES: Readonly<Record<RequiredInput, string>> = {
  word: 'Hebrew word without niqqud',
  meanings: 'English meaning',
  partOfSpeech: 'part of speech',
  gender: 'gender',
  wordPointed: 'Hebrew word with niqqud',
  pastUnpointed: 'past for “he” without niqqud',
  binyan: 'binyan',
  root: 'root',
};

/** The draft's Hebrew word as typed, or blank while it is still English. */
export function hebrewWord({ word }: Pick<CardInputsDraft, 'word'>): string {
  return isEnglish(word) ? '' : word;
}

type Niqqud = 'with' | 'without';

function wordForm({ partOfSpeech, verb }: Pick<CardInputsDraft, 'partOfSpeech' | 'verb'>): string {
  if (partOfSpeech === 'verb') return hasInfinitive(verb.binyan) ? 'infinitive' : 'past for “he”';
  if (partOfSpeech === 'adjective') return 'masculine singular';
  return 'Hebrew word';
}

/** The label on one of the word's own inputs, which names the form `draft` is learned by. */
export function wordLabel(
  draft: Pick<CardInputsDraft, 'partOfSpeech' | 'verb'>,
  niqqud: Niqqud,
): string {
  const form = wordForm(draft);
  return `${form.charAt(0).toUpperCase()}${form.slice(1)}, ${niqqud} niqqud`;
}

/** How the editor's messages name each required input of `draft`, as its label does. */
export function inputName(input: RequiredInput, draft: CardInputsDraft): string {
  if (input === 'word') return `${wordForm(draft)} without niqqud`;
  if (input === 'wordPointed') return `${wordForm(draft)} with niqqud`;
  return INPUT_NAMES[input];
}

function ifBlank(input: RequiredInput, value: string | undefined): RequiredInput[] {
  return (value ?? '').trim() === '' ? [input] : [];
}

// A root may stay blank, even a verb's: nearly every verb has one, but Wiktionary lacks some, and
// the human shouldn't have to work one out to save a card. Only a typed root can be mistyped, which
// counts as missing, unless it is left over from a part of speech that showed it.
function ifMistypedRoot({ partOfSpeech, root }: CardInputsDraft): RequiredInput[] {
  return showsRoot(partOfSpeech) && root.trim() !== '' && formatRoot(root) === undefined
    ? ['root']
    : [];
}

function showsRoot(partOfSpeech: PartOfSpeech | undefined): boolean {
  return partOfSpeech === 'noun' || partOfSpeech === 'verb' || partOfSpeech === 'adjective';
}

/** The root `draft` will save, as `formatRoot` writes it, or `undefined` while it has none. */
export function draftRoot({ partOfSpeech, root }: CardInputsDraft): string | undefined {
  return showsRoot(partOfSpeech) ? formatRoot(root) : undefined;
}

/**
 * Whether `draft` can't go without its word's niqqud. `Answer pointed` holds a verb's past only after
 * its pointed infinitive, so a past typed with niqqud would otherwise be lost.
 */
export function requiresPointedWord(draft: CardInputsDraft): boolean {
  return holdsVerbPast(draft) && draft.verb.pastPointed.trim() !== '';
}

/** The required inputs still blank in `draft`, or not yet Hebrew, in the order the editor shows them. */
export function missingInputs(draft: CardInputsDraft): RequiredInput[] {
  return [
    ...(hasHebrewLetters(draft.word) ? [] : (['word'] as const)),
    ...ifBlank('meanings', filledMeanings(draft.meanings)[0]?.english),
    ...ifBlank('partOfSpeech', draft.partOfSpeech),
    // A noun's gender sits before the pointed word, and a verb's past, binyan and any root after it.
    ...(draft.partOfSpeech === 'noun' ? missingNounInputs(draft.noun) : []),
    ...(requiresPointedWord(draft) ? ifBlank('wordPointed', draft.wordPointed) : []),
    ...(draft.partOfSpeech === 'verb' ? missingVerbInputs(draft.verb) : []),
    ...ifMistypedRoot(draft),
  ];
}

/** Whether `draft`'s note holds a past: a verb's, while its binyan has an infinitive to go beside. */
export function holdsVerbPast({ partOfSpeech, verb }: CardInputsDraft): boolean {
  return partOfSpeech === 'verb' && hasInfinitive(verb.binyan);
}

/** `draft` as `CardInputs` once every required input is filled, else `undefined`. */
export function completeInputs(draft: CardInputsDraft): CardInputs | undefined {
  const { partOfSpeech, noun, verb, adjective, root, meanings: meaningLines, ...word } = draft;
  if (partOfSpeech === undefined || missingInputs(draft).length > 0) return undefined;
  const formattedRoot = formatRoot(root) ?? '';
  switch (partOfSpeech) {
    case 'noun': {
      const meanings = completeMeanings(meaningLines);
      const nounInputs = completeNoun(noun);
      return (
        meanings &&
        nounInputs && { ...word, partOfSpeech, meanings, root: formattedRoot, noun: nounInputs }
      );
    }
    case 'verb': {
      const meanings = completeVerbMeanings(meaningLines);
      const verbInputs = completeVerb(verb);
      return (
        meanings &&
        verbInputs && { ...word, partOfSpeech, meanings, root: formattedRoot, verb: verbInputs }
      );
    }
    case 'adjective': {
      const meanings = completeMeanings(meaningLines);
      return meanings && { ...word, partOfSpeech, meanings, root: formattedRoot, adjective };
    }
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other': {
      const meanings = completeMeanings(meaningLines);
      return meanings && { ...word, partOfSpeech, meanings };
    }
  }
}
