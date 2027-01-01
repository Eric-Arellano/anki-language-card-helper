import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { isEnglish } from '@anki-hebrew/hebrew/letters.ts';
import { toDefectiveKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import type { GrammarFormKey } from '../grammar/forms.ts';
import { type CardInputsDraft, hebrewWord } from '../inputs.ts';
import { type PrefillChoices, prefillBlanks, prefillDraft } from './prefill.ts';

/** The dictionary entry the inputs were last filled from, and what undoes it. */
export type EntryPick = {
  entry: DictionaryEntry;
  // Whether it kept every input already filled in.
  onlyBlanks: boolean;
  choices: PrefillChoices;
  // The forms that the learner wants none of the choices for, so that a blank one counts as answered.
  // *Rejected: taking a question left alone to mean none, because nothing tells that from a learner who
  // didn't see it.*
  declinedForms: readonly GrammarFormKey[];
  // Meanings too, since one entry's definitions are wrong for another.
  before: CardInputsDraft;
  filledWord: string;
};

/**
 * `before` filled from `entry`: or only its blanks, for a word Anki holds. English in the word
 * counts as blank, since it only found the entry.
 * *Rejected: checking only the meaning typed in English, because then the two languages would follow
 * different rules.*
 */
export function pickEntry(
  before: CardInputsDraft,
  entry: DictionaryEntry,
  { onlyBlanks }: { onlyBlanks: boolean },
): { inputs: CardInputsDraft; picked: EntryPick } {
  const { draft, choices } = (onlyBlanks ? prefillBlanks : prefillDraft)(
    { ...before, word: hebrewWord(before) },
    entry,
  );
  return {
    inputs: draft,
    picked: { entry, onlyBlanks, choices, declinedForms: [], before, filledWord: draft.word },
  };
}

/**
 * The inputs without the entry's values once `word`, typed after the pick, is another word, which
 * the entry's forms don't fit. `undefined` while `word` still fits the entry.
 */
export function inputsForAnotherWord(
  { before, filledWord }: EntryPick,
  word: string,
): CardInputsDraft | undefined {
  return stillSpellsEntry(word, filledWord) ? undefined : { ...before, word };
}

// Retyping keeps the entry while the word still spells it, ignoring ו and י, as when `אוירון` is
// written `אווירון`. Typing into a word the entry left blank, like an infinitive it gives only
// pointed, keeps it too, but English there looks up another word.
function stillSpellsEntry(word: string, filledWord: string): boolean {
  if (isEnglish(word)) return false;
  return filledWord === '' || toDefectiveKey(word) === toDefectiveKey(filledWord);
}
