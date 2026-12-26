import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import { type FormsByLabel, formsHtml } from './forms.ts';

// The forms are pointed, as the human copies them from a dictionary, and any may be blank.
export type AdjectiveInputs = {
  feminine: string;
  masculinePlural: string;
  femininePlural: string;
};

export function emptyAdjectiveInputs(): AdjectiveInputs {
  return { feminine: '', masculinePlural: '', femininePlural: '' };
}

/** The fields an adjective's inputs write, given `word` as Anki field HTML. */
export function composeAdjectiveFields(word: string, adjective: AdjectiveInputs): FieldValues {
  return {
    answer: word,
    forms: formsHtml([
      ['feminine', adjective.feminine],
      ['masculine plural', adjective.masculinePlural],
      ['feminine plural', adjective.femininePlural],
    ]),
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
