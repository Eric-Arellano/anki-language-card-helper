import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import type { WordUsage } from '@anki-hebrew/hebrew/usage.ts';
import type { CardInputsDraft } from './inputs.ts';
import { type LabeledForm, labeledLine } from './parts-of-speech/forms.ts';

function labeled(forms: Record<string, string>): LabeledForm[] {
  return Object.entries(forms).map(([label, form]) => ({ label, form }));
}

// A preposition's and other's are typed into `Forms` by hand, one `label: form` line each. Unlike
// `formsByLabel`, a line keeps any label or none, since every form typed is one the word takes.
function formsFieldLines(formsField: string): LabeledForm[] {
  return formsField.split('\n').map(labeledLine);
}

function allLabeledForms(inputs: CardInputsDraft, formsField: string): LabeledForm[] {
  switch (inputs.partOfSpeech) {
    case 'noun':
      return labeled({
        plural: inputs.noun.plural,
        feminine: inputs.noun.feminine,
        'feminine plural': inputs.noun.femininePlural,
      });
    case 'verb':
      return labeled({
        'past (he)': inputs.verb.pastPointed,
        'present (he)': inputs.verb.present,
        'future (he)': inputs.verb.future,
      });
    case 'adjective':
      return labeled({
        feminine: inputs.adjective.feminine,
        'masculine plural': inputs.adjective.masculinePlural,
        'feminine plural': inputs.adjective.femininePlural,
      });
    case 'preposition':
    case 'other':
      return formsFieldLines(formsField);
    case 'adverb':
    case 'phrase':
    case undefined:
      return [];
  }
}

/** The word's other forms that the inputs and `Forms` hold, trimmed, leaving out the blank. */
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
