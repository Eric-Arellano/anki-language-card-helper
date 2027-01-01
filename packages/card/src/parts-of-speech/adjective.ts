import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import type { DictionaryAdjective } from '@anki-hebrew/dictionary/types.ts';
import { type Choices, choicesAmong, onlyValue } from './entry-values.ts';
import { type FormLabel, type FormsByLabel, formsHtml, type LabeledForm } from './forms.ts';

// The forms are pointed, as the learner copies them from a dictionary, and any may be blank.
export type AdjectiveInputs = {
  feminine: string;
  masculinePlural: string;
  femininePlural: string;
};

/** In the order of their inputs. */
export const ADJECTIVE_FORMS = ['feminine', 'masculinePlural', 'femininePlural'] as const;

export function emptyAdjectiveInputs(): AdjectiveInputs {
  return { feminine: '', masculinePlural: '', femininePlural: '' };
}

/** An adjective's inputs from its dictionary entry, with the choices where it gives several values. */
export function adjectiveFromEntry({
  feminineSingulars,
  masculinePlurals,
  femininePlurals,
}: DictionaryAdjective): { adjective: AdjectiveInputs; choices: Choices<AdjectiveInputs> } {
  return {
    adjective: {
      feminine: onlyValue(feminineSingulars),
      masculinePlural: onlyValue(masculinePlurals),
      femininePlural: onlyValue(femininePlurals),
    },
    choices: {
      feminine: choicesAmong(feminineSingulars),
      masculinePlural: choicesAmong(masculinePlurals),
      femininePlural: choicesAmong(femininePlurals),
    },
  };
}

/** The fields an adjective's inputs write, given `word` as Anki field HTML. */
export function composeAdjectiveFields(word: string, adjective: AdjectiveInputs): FieldValues {
  return {
    answer: word,
    forms: formsHtml(labeledAdjectiveForms(adjective)),
  };
}

/** An adjective's inputs from the `Forms` that `composeAdjectiveFields` wrote. */
export function adjectiveInputsFrom(forms: FormsByLabel): AdjectiveInputs {
  return {
    feminine: forms.get('feminine') ?? '',
    masculinePlural: forms.get('masculine plural') ?? '',
    femininePlural: forms.get('feminine plural') ?? '',
  };
}

export function labeledAdjectiveForms({
  feminine,
  masculinePlural,
  femininePlural,
}: AdjectiveInputs): LabeledForm<FormLabel>[] {
  return [
    { label: 'feminine', form: feminine },
    { label: 'masculine plural', form: masculinePlural },
    { label: 'feminine plural', form: femininePlural },
  ];
}
