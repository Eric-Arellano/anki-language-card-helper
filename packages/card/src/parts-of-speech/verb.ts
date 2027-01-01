import { textToAnkiFieldHtml } from '@anki-hebrew/anki/html.ts';
import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import type { DictionaryEntry, DictionaryInfinitive } from '@anki-hebrew/dictionary/types.ts';
import {
  type Binyan,
  type BinyanWithInfinitive,
  hasInfinitive,
} from '@anki-hebrew/hebrew/binyan.ts';
import { toDefectiveKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { type Choices, choicesAmong, onlyValue } from './entry-values.ts';
import { type FormsByLabel, formsHtml, type LabeledForm } from './forms.ts';

// The forms for “he”, there to see beside the infinitive. They are pointed, as the learner copies
// them from a dictionary, and any may be blank. The past is quizzed, so it is in the answers
// below rather than here; a tricky form is what quizzes any other form.
//
// *Rejected: suggesting tricky forms as `irregularPlurals` does for a noun. What's regular depends on the
// binyan and the root, so a simple check flags `להגיע` and misses `לאכול`, and the forms worth
// quizzing, like `אֶלְמַד`, usually aren't these.*
type VerbForms = { present: string; future: string };

// The past for “he”, pointed and not, as the answers quiz it beside the infinitive. The one
// without niqqud is its own input, since stripping the pointed past is wrong: `דִּבֵּר` is spelled
// `דיבר`. A verb without an infinitive goes by its past, so it has no second one.
export type VerbInputs = VerbForms &
  (
    | { binyan: BinyanWithInfinitive; pastPointed: string; pastUnpointed: string }
    | { binyan: Exclude<Binyan, BinyanWithInfinitive> }
  );

export type VerbDraft = VerbForms & {
  binyan: Binyan | undefined;
  pastPointed: string;
  pastUnpointed: string;
};

export function emptyVerbDraft(): VerbDraft {
  return { binyan: undefined, pastPointed: '', pastUnpointed: '', present: '', future: '' };
}

type VerbEntry = Extract<DictionaryEntry, { partOfSpeech: 'verb' }>;

/** A verb's inputs from its dictionary entry, with the choices where it gives several values. */
export function verbFromEntry(
  { title, pointed = '', verb: entry }: VerbEntry,
  typedWord: string,
): {
  word: string;
  wordPointed: string;
  verb: VerbDraft;
  choices: Choices<VerbDraft>;
  infinitives: DictionaryInfinitive[] | undefined;
} {
  const { binyan, infinitives, presents, futures } = entry;
  const verb = {
    binyan,
    pastPointed: pointed,
    present: onlyValue(presents),
    future: onlyValue(futures),
  };
  const choices = { present: choicesAmong(presents), future: choicesAmong(futures) };
  // The deck's verbs go by their infinitive, while the dictionary's go by the past 3ms, which
  // the note quizzes beside it: the past can't predict the infinitive, `הָלַךְ` → `לָלֶכֶת`,
  // nor the infinitive the past. The infinitive is what “to speak” asks for and what follows
  // “I want”. A pu'al or huf'al has none, so it goes by its past, as a noun goes by its title.
  // *Rejected: the past 3ms as the word, because over a quarter share their spelling with
  // another entry, like `כתב` with the noun, where under 1% of infinitives do.*
  if (!hasInfinitive(binyan)) {
    return {
      word: title,
      wordPointed: pointed,
      verb: { ...verb, pastUnpointed: '' },
      choices,
      infinitives: undefined,
    };
  }
  const infinitive = infinitives.length === 1 ? infinitives[0] : undefined;
  return {
    word: infinitive === undefined ? '' : unpointedInfinitive(infinitive, typedWord),
    wordPointed: infinitive?.pointed ?? '',
    // The title is the dictionary's own spelling of the past.
    verb: { ...verb, pastUnpointed: title },
    choices,
    infinitives: choicesAmong(infinitives),
  };
}

// The learner's spelling stands in for one the dictionary lacks, so long as it is this infinitive.
function unpointedInfinitive({ pointed, unpointed }: DictionaryInfinitive, typed: string): string {
  if (unpointed !== undefined) return unpointed;
  return toDefectiveKey(typed) === toDefectiveKey(pointed) ? typed.trim() : '';
}

/** The infinitives to offer beside `held`, the pointed one that a note being edited holds. */
export function infinitiveChoices(
  held: string,
  infinitives: readonly DictionaryInfinitive[],
): DictionaryInfinitive[] | undefined {
  const differs =
    held.trim() !== '' && infinitives.some(({ pointed }) => !isSamePointedText(held, pointed));
  return differs ? [...infinitives] : choicesAmong(infinitives);
}

/** The forms with niqqud that the editor shows for a verb, beside its word. */
export function verbFormsShown({ binyan }: VerbDraft): ('pastPointed' | 'present' | 'future')[] {
  return hasInfinitive(binyan) ? ['pastPointed', 'present', 'future'] : ['present', 'future'];
}

// The past comes before the binyan in the editor's row of forms, and is there only while the
// binyan has an infinitive to go beside.
export function missingVerbInputs({
  binyan,
  pastUnpointed,
}: VerbDraft): ('pastUnpointed' | 'binyan')[] {
  return [
    ...(hasInfinitive(binyan) && pastUnpointed.trim() === '' ? (['pastUnpointed'] as const) : []),
    ...(binyan === undefined ? (['binyan'] as const) : []),
  ];
}

export function completeVerb({
  binyan,
  pastPointed,
  pastUnpointed,
  ...forms
}: VerbDraft): VerbInputs | undefined {
  if (binyan === undefined) return undefined;
  return hasInfinitive(binyan)
    ? { ...forms, binyan, pastPointed, pastUnpointed }
    : { ...forms, binyan };
}

// The infinitive, then the past, as `ללכת הלך`: neither predicts the other. Each meaning's
// preposition is in `Meanings`, which the Writing card blanks on the front.
// *Rejected: the preposition here, because one slot can't hold a preposition per meaning, and
// Anki grades the typed answer exactly.*
function withPast(word: string, past: string): string {
  const trimmed = past.trim();
  return trimmed === '' ? word : `${word} ${textToAnkiFieldHtml(trimmed)}`;
}

/** The fields a verb's inputs write, given `word` and `wordPointed` as Anki field HTML. */
export function composeVerbFields(
  word: string,
  wordPointed: string,
  verb: VerbInputs,
): FieldValues {
  return {
    ...('pastUnpointed' in verb
      ? {
          answer: withPast(word, verb.pastUnpointed),
          answerPointed: withPast(wordPointed, verb.pastPointed),
        }
      : { answer: word, answerPointed: wordPointed }),
    binyan: verb.binyan,
    forms: formsHtml([
      { label: 'present', form: verb.present },
      { label: 'future', form: verb.future },
    ]),
  };
}

/**
 * A verb's inputs from the fields `composeVerbFields` wrote, where `pastPointed` and
 * `pastUnpointed` are what its answers hold after the word.
 */
export function verbDraftFrom({
  binyan,
  forms,
  pastPointed,
  pastUnpointed,
}: Pick<VerbDraft, 'binyan'> & {
  forms: FormsByLabel;
  pastPointed: string | undefined;
  pastUnpointed: string | undefined;
}): VerbDraft {
  return {
    binyan,
    pastPointed: pastPointed ?? '',
    pastUnpointed: pastUnpointed ?? '',
    present: forms.get('present') ?? '',
    future: forms.get('future') ?? '',
  };
}

export function labeledVerbForms({
  binyan,
  pastPointed,
  present,
  future,
}: VerbDraft): LabeledForm[] {
  return [
    ...(hasInfinitive(binyan) ? [{ label: 'past (he)', form: pastPointed }] : []),
    { label: 'present (he)', form: present },
    { label: 'future (he)', form: future },
  ];
}
