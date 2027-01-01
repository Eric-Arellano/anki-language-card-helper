import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import type { DictionaryNoun } from '@anki-hebrew/dictionary/types.ts';
import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import { type Choices, choicesAmong, onlyValue } from './entry-values.ts';
import { type FormLabel, type FormsByLabel, formsHtml, type LabeledForm } from './forms.ts';
import { answerTov, isPluralTov, pointedAnswerTov } from './tov.ts';

// The forms are pointed, as the learner copies them from a dictionary, and any may be blank. A noun
// that is only ever plural, like מים, has no other forms. Of the rest, only a masculine noun
// can have a feminine counterpart (כלב → כלבה), and most have none.
export type NounInputs =
  | { pluralOnly: true; gender: Gender }
  | { pluralOnly: false; gender: 'm'; plural: string; feminine: string; femininePlural: string }
  | { pluralOnly: false; gender: 'f' | 'mf'; plural: string };

// The gender starts unchosen, so the editor never guesses it. Every form is kept whatever the
// gender, so switching back loses nothing.
export type NounDraft = {
  gender: Gender | undefined;
  pluralOnly: boolean;
  plural: string;
  feminine: string;
  femininePlural: string;
};

// A gender comes with its `pluralOnly`, which is never offered alone.
export type NounChoices = Choices<Omit<NounDraft, 'pluralOnly'>>;

export function emptyNounDraft(): NounDraft {
  return { gender: undefined, pluralOnly: false, plural: '', feminine: '', femininePlural: '' };
}

/** A noun's inputs from its dictionary entry, with the choices where it gives several values. */
export function nounFromEntry({
  gender,
  plurals,
  feminineSingulars,
  femininePlurals,
}: DictionaryNoun): { noun: NounDraft; choices: NounChoices } {
  return {
    noun: {
      gender: gender?.gender,
      pluralOnly: gender?.pluralOnly ?? false,
      plural: onlyValue(plurals),
      feminine: onlyValue(feminineSingulars),
      femininePlural: onlyValue(femininePlurals),
    },
    choices: {
      plural: choicesAmong(plurals),
      feminine: choicesAmong(feminineSingulars),
      femininePlural: choicesAmong(femininePlurals),
    },
  };
}

/** The forms that the editor shows for a noun, the plural first. */
export function nounFormsShown({
  gender,
  pluralOnly,
}: NounDraft): ('plural' | 'feminine' | 'femininePlural')[] {
  if (gender === undefined || pluralOnly) return [];
  return gender === 'm' ? ['plural', 'feminine', 'femininePlural'] : ['plural'];
}

export function missingNounInputs({ gender }: NounDraft): 'gender'[] {
  return gender === undefined ? ['gender'] : [];
}

// Drops the forms that the gender, or being only plural, rules out.
export function completeNoun({
  gender,
  pluralOnly,
  plural,
  ...counterpart
}: NounDraft): NounInputs | undefined {
  if (gender === undefined) return undefined;
  if (pluralOnly) return { pluralOnly, gender };
  return gender === 'm'
    ? { pluralOnly, gender, plural, ...counterpart }
    : { pluralOnly, gender, plural };
}

/** The fields a noun's inputs write, given `word` and `wordPointed` as Anki field HTML. */
export function composeNounFields(
  word: string,
  wordPointed: string,
  noun: NounInputs,
): FieldValues {
  return {
    answer: `${word} ${answerTov(noun)}`,
    answerPointed: wordPointed === '' ? '' : `${wordPointed} ${pointedAnswerTov(noun)}`,
    gender: noun.gender,
    forms: formsHtml(formLines(noun)),
  };
}

/**
 * A noun's inputs from the fields `composeNounFields` wrote, where `tov` is what its
 * answer holds after the word.
 */
export function nounDraftFrom({
  gender,
  forms,
  tov,
}: {
  gender: Gender | undefined;
  forms: FormsByLabel;
  tov: string | undefined;
}): NounDraft {
  return {
    gender,
    pluralOnly: tov !== undefined && isPluralTov(tov),
    plural: forms.get('plural') ?? forms.get('masculine plural') ?? '',
    feminine: forms.get('feminine') ?? '',
    femininePlural: forms.get('feminine plural') ?? '',
  };
}

export function labeledNounForms(noun: NounInputs): LabeledForm[] {
  if (noun.pluralOnly) return [];
  const plural = { label: 'plural', form: noun.plural };
  if (noun.gender !== 'm') return [plural];
  return [
    plural,
    { label: 'feminine', form: noun.feminine },
    { label: 'feminine plural', form: noun.femininePlural },
  ];
}

// The plural alone, as דג has, or all three forms once a masculine noun has a feminine counterpart,
// as כלב has כלבה.
function formLines(noun: NounInputs): LabeledForm<FormLabel>[] {
  if (noun.pluralOnly) return [];
  if (noun.gender !== 'm' || (noun.feminine.trim() === '' && noun.femininePlural.trim() === '')) {
    return [{ label: 'plural', form: noun.plural }];
  }
  return [
    { label: 'feminine', form: noun.feminine },
    { label: 'masculine plural', form: noun.plural },
    { label: 'feminine plural', form: noun.femininePlural },
  ];
}
