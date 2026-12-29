import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import {
  ankiFieldHtmlToText,
  splitAtLineBreaks,
  textToAnkiFieldHtml,
} from '@anki-hebrew/anki/html.ts';
import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import type { WordUsage } from '@anki-hebrew/hebrew/usage.ts';
import type { CardInputsDraft } from '../inputs.ts';

// Each label a part of speech's inputs write in `Forms`, with the abbreviation that words saved
// before the labels were spelled out still hold.
const ABBREVIATIONS = {
  plural: 'pl',
  feminine: 'f',
  'masculine plural': 'm.pl',
  'feminine plural': 'f.pl',
  present: 'pres',
  future: 'fut',
} as const;

export type FormLabel = keyof typeof ABBREVIATIONS;
export type FormLine = [label: FormLabel, form: string];
export type FormsByLabel = ReadonlyMap<FormLabel, string>;

const FORM_LABELS = Object.keys(ABBREVIATIONS) as FormLabel[];

function toFormLabel(text: string): FormLabel | undefined {
  return FORM_LABELS.find((label) => label === text || ABBREVIATIONS[label] === text);
}

/** The `Forms` field: one `label: form` line each. A blank form is left out, not labelled. */
export function formsHtml(lines: readonly FormLine[]): string {
  return lines
    .map(([label, form]): FormLine => [label, form.trim()])
    .filter(([, form]) => form !== '')
    .map(([label, form]) => `${label}: ${textToAnkiFieldHtml(form)}`)
    .join('<br>');
}

/**
 * Each form in a `Forms` field by its label, as `formsHtml` wrote them. A line with any other label
 * or none is left out, and of a label on two lines, the first.
 */
export function formsByLabel(html: string): FormsByLabel {
  const lines = splitAtLineBreaks(html).flatMap((line): FormLine[] => {
    // Unlike `formsFieldLines`, only labels like those `formsHtml` writes count, since what this
    // finds refills a part of speech's inputs, and a hand-typed line must not land in one.
    const { label, form } = labeledLine(ankiFieldHtmlToText(line));
    const known = toFormLabel(label);
    return known === undefined ? [] : [[known, form.trim()]];
  });
  return new Map(
    lines.filter(([label], index) => lines.findIndex(([other]) => other === label) === index),
  );
}

/**
 * The `Forms` to save over `held`: `held` itself where `forms` only spells out its labels, so
 * opening a word saved with the abbreviations is no change.
 */
export function formsOver(held: string, forms: string): string {
  const spelledOut = splitAtLineBreaks(held)
    .map((line) => line.replace(/^[^:]*/, (label) => toFormLabel(label) ?? label))
    .join('<br>');
  const changes = changedFields({ Forms: spelledOut }, { Forms: forms });
  return Object.keys(changes).length === 0 ? held : forms;
}

export type LabeledForm = { label: string; form: string };

function labeled(forms: Record<string, string>): LabeledForm[] {
  return Object.entries(forms).map(([label, form]) => ({ label, form }));
}

function labeledLine(line: string): LabeledForm {
  const colon = line.indexOf(':');
  return colon === -1
    ? { label: '', form: line }
    : { label: line.slice(0, colon).trim(), form: line.slice(colon + 1) };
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
