import { textToAnkiFieldHtml } from '@anki-hebrew/anki/html.ts';
import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import {
  type Binyan,
  type BinyanWithInfinitive,
  hasInfinitive,
} from '@anki-hebrew/hebrew/binyan.ts';
import { type FormsByLabel, formsHtml } from './forms.ts';

// The forms for “he”, there to see beside the infinitive. They are pointed, as the human copies
// them from a dictionary, and any may be blank. The past is quizzed, so it is in the answers
// below rather than here; a variant is what quizzes any other form.
//
// *Rejected: suggesting variants as `pluralHints` does for a noun. What's regular depends on the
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
      ['present', verb.present],
      ['future', verb.future],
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
