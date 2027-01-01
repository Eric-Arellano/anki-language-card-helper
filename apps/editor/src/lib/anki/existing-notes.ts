import type { AnkiReadClient, NoteInfo } from '@anki-hebrew/anki/client.ts';
import { ankiFieldAsLines } from '@anki-hebrew/anki/field-lines.ts';
import { FIELDS, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import {
  searchByFieldContainingKey,
  searchByFieldEquals,
  searchByNoteType,
  searchForAny,
} from '@anki-hebrew/anki/search.ts';
import { toComparisonKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { fieldHtml, fieldText } from '#lib/anki/notes.ts';
import { notesSharingMeaning } from '#lib/anki/same-meaning-notes.ts';

// As plain text, for a reader choosing which note to open. `partOfSpeech` is as the note holds it,
// often blank in old notes.
export type ExistingNote = {
  noteId: number;
  word: string;
  wordPointed: string;
  partOfSpeech: string;
  // Line by line, as the card shows them.
  meanings: string[];
};

// Each note in one list only, the first that fits: its word, then its root, then containing the word.
export type ExistingNotes = {
  exactMatches: ExistingNote[];
  sameRootMatches: ExistingNote[];
  relatedMatches: ExistingNote[];
};

const NONE: ExistingNotes = { exactMatches: [], sameRootMatches: [], relatedMatches: [] };

function existingNote(note: NoteInfo): ExistingNote {
  return {
    noteId: note.noteId,
    word: fieldText(note, FIELDS.word),
    wordPointed: fieldText(note, FIELDS.wordPointed),
    partOfSpeech: fieldText(note, FIELDS.partOfSpeech),
    meanings: ankiFieldAsLines(fieldHtml(note, FIELDS.meanings)),
  };
}

function partition(
  notes: readonly NoteInfo[],
  comparisonKeys: readonly string[],
  sameRootNoteIds: readonly number[],
): ExistingNotes {
  const existingNotes = notes.map(existingNote);
  const exactMatches = existingNotes.filter((note) =>
    comparisonKeys.includes(toComparisonKey(note.word)),
  );
  const rest = existingNotes.filter((note) => !exactMatches.includes(note));
  const sameRootMatches = rest.filter((note) => sameRootNoteIds.includes(note.noteId));
  const relatedMatches = rest.filter((note) => !sameRootMatches.includes(note));
  return { exactMatches, sameRootMatches, relatedMatches };
}

/**
 * The notes whose unpointed field holds any of `words`, such as an infinitive and its lemma, and
 * those whose root is `root`, as `formatRoot` writes it.
 */
export async function findExistingNotes(
  anki: AnkiReadClient,
  words: readonly string[],
  root?: string,
): Promise<ExistingNotes> {
  const comparisonKeys = [...new Set(words.map(toComparisonKey))].filter((key) => key !== '');
  if (comparisonKeys.length === 0) return NONE;

  const byNoteType = searchByNoteType(NOTE_TYPE);
  const fieldTerms = comparisonKeys.map((key) => searchByFieldContainingKey(FIELDS.word.name, key));
  // Separate searches, so a note is sorted by which one found it, not by rereading its `Root`.
  const [wordNoteIds, sameRootNoteIds] = await Promise.all([
    anki('findNotes', { query: `${byNoteType} ${searchForAny(fieldTerms)}` }),
    root === undefined
      ? []
      : anki('findNotes', {
          query: `${byNoteType} ${searchByFieldEquals(FIELDS.root.name, root)}`,
        }),
  ]);
  const noteIds = [...new Set([...wordNoteIds, ...sameRootNoteIds])];
  if (noteIds.length === 0) return NONE;

  return partition(await anki('notesInfo', { notes: noteIds }), comparisonKeys, sameRootNoteIds);
}

/** The notes with any of `english` as a whole sense, each of them an exact match. */
export async function findNotesMeaning(
  anki: AnkiReadClient,
  english: readonly string[],
): Promise<ExistingNotes> {
  return {
    ...NONE,
    exactMatches: (await notesSharingMeaning(anki, english)).map(existingNote),
  };
}

/** Whether the deck has `word` itself, and not only a longer word that holds it. */
export async function deckHasWord(anki: AnkiReadClient, word: string): Promise<boolean> {
  const query = `${searchByNoteType(NOTE_TYPE)} ${searchByFieldEquals(FIELDS.word.name, word)}`;
  return (await anki('findNotes', { query })).length > 0;
}
