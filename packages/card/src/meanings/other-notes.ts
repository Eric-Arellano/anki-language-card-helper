// How a save changes the deck's other words: once the deck has רכב for “car”, the older card of מכונית
// has to say “not רכב” too.

import { sharedSenses } from '@anki-hebrew/dictionary/senses.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { otherWordsFromHtml, replaceOtherWords } from './html.ts';
import { type DeckWord, otherWordsFor } from './other-words.ts';

/** A word in the deck, with what a save needs to change it. */
export type DeckNote = DeckWord & {
  noteId: number;
  /** When Anki last changed the note, which says whether it changed since. */
  mod: number;
  /** The unpointed word, as a comparison key. */
  spelling: string;
  meaningsHtml: string;
};

/** The word a save writes. */
export type SavedWord = DeckWord & {
  /** `undefined` until Anki holds it. */
  noteId: number | undefined;
  /** How it is spelled, as comparison keys. Another note spelled so is for the same word. */
  spellings: readonly string[];
  /** Its English in Anki now, which the save may take away. */
  meaningsBefore: readonly string[];
};

export type OtherNoteChange = Pick<DeckNote, 'noteId' | 'mod' | 'word'> & {
  effect: NamingEffect;
  /**
   * The note's new `Meanings`, or `undefined` where someone edited the field in Anki, since writing it
   * again could lose what they did.
   */
  newMeaningsHtml: string | undefined;
};

/** What changes on the other note's cards, as far as the word being saved goes. */
export type NamingEffect =
  // They start to name it, or its new spelling.
  | { kind: 'startsNaming'; word: string }
  | { kind: 'stopsNaming'; word: string }
  // They name it rightly already, but not the deck's other words for the same English.
  | { kind: 'updatesOtherNames' };

type NameChange = { english: string; before: readonly string[]; after: readonly string[] };

function includesWord(words: readonly string[], word: string): boolean {
  return words.some((other) => isSamePointedText(other, word));
}

function areSameWords(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((word) => includesWord(b, word));
}

function effectOf(
  nameChanges: readonly NameChange[],
  word: string,
  wordInAnki: string,
): NamingEffect {
  if (
    nameChanges.some(
      ({ before, after }) => includesWord(after, word) && !includesWord(before, word),
    )
  )
    return { kind: 'startsNaming', word };
  if (
    nameChanges.some(
      ({ before, after }) => includesWord(before, wordInAnki) && !includesWord(after, wordInAnki),
    )
  )
    return { kind: 'stopsNaming', word: wordInAnki };
  return { kind: 'updatesOtherNames' };
}

/**
 * The other notes that name the wrong words once `saved` is in the deck. Only a meaning that `saved`
 * shares, or shared before, changes. It then names every word that it would if its own note were saved.
 * `notes` are those that share a meaning with `saved` or with one of its others.
 */
export function changesToOtherNotes(
  saved: SavedWord,
  notes: readonly DeckNote[],
): OtherNoteChange[] {
  function isSaved({ noteId }: DeckNote): boolean {
    return noteId === saved.noteId;
  }
  const wordInAnki = notes.find(isSaved)?.word ?? saved.word;
  // In its place, so that a name keeps its place in a list.
  const deck: readonly (DeckWord & { spelling?: string })[] = notes.some(isSaved)
    ? notes.map((note) => (isSaved(note) ? saved : note))
    : [...notes, saved];

  return notes
    .filter((note) => !isSaved(note) && !saved.spellings.includes(note.spelling))
    .flatMap((note) => {
      const others = deck.filter(({ spelling }) => spelling !== note.spelling);
      const namesNow = otherWordsFromHtml(note.meaningsHtml);
      const nameChanges: NameChange[] = note.meanings
        .filter(
          (english) =>
            sharedSenses([english], [...saved.meaningsBefore, ...saved.meanings]).length > 0,
        )
        .map((english) => ({
          english,
          before: namesNow.get(english) ?? [],
          after: otherWordsFor(english, others).named,
        }))
        .filter(({ before, after }) => !areSameWords(before, after));
      if (nameChanges.length === 0) return [];
      const names = new Map([
        ...namesNow,
        ...nameChanges.map(({ english, after }) => [english, after] as const),
      ]);
      return {
        noteId: note.noteId,
        mod: note.mod,
        word: note.word,
        effect: effectOf(nameChanges, saved.word, wordInAnki),
        newMeaningsHtml: replaceOtherWords(note.meaningsHtml, names),
      };
    });
}
