import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import type { WordUsage } from '@anki-hebrew/hebrew/usage.ts';
import type { CardInputsDraft } from './inputs.ts';
import { labeledAdjectiveForms } from './parts-of-speech/adjective.ts';
import { type LabeledForm, labeledLine } from './parts-of-speech/forms.ts';
import { completeNoun, labeledNounForms } from './parts-of-speech/noun.ts';
import { labeledVerbForms } from './parts-of-speech/verb.ts';

// A preposition's and other's are typed into `Forms` by hand, one `label: form` line each. Unlike
// `formsByLabel`, a line keeps any label or none, since every form typed is one the word takes.
function formsFieldLines(formsField: string): LabeledForm[] {
  return formsField.split('\n').map(labeledLine);
}

function allLabeledForms(inputs: CardInputsDraft, formsField: string): LabeledForm[] {
  switch (inputs.partOfSpeech) {
    case 'noun': {
      const noun = completeNoun(inputs.noun);
      return noun === undefined ? [] : labeledNounForms(noun);
    }
    case 'verb':
      return labeledVerbForms(inputs.verb);
    case 'adjective':
      return labeledAdjectiveForms(inputs.adjective);
    case 'preposition':
    case 'other':
      return formsFieldLines(formsField);
    case 'adverb':
    case 'phrase':
    case undefined:
      return [];
  }
}

/**
 * The word's other forms that the inputs and `Forms` hold, trimmed, leaving out the blank and any that
 * the grammar hides.
 */
export function labeledForms(inputs: CardInputsDraft, formsField: string): LabeledForm[] {
  return allLabeledForms(inputs, formsField)
    .map(({ label, form }) => ({ label, form: form.trim() }))
    .filter(({ form }) => form !== '');
}

/** The forms an example may use the word by: the word itself, pointed or not, and its others. */
export function wordUsage(inputs: CardInputsDraft, formsField: string): WordUsage {
  return {
    forms: [
      inputs.word,
      inputs.wordPointed,
      ...labeledForms(inputs, formsField).map(({ form }) => form),
    ],
    // A verb's forms are for “he”, while an example may conjugate it any way: `דיברתי` for
    // `לְדַבֵּר`.
    root: inputs.partOfSpeech === 'verb' ? formatRoot(inputs.root) : undefined,
  };
}
