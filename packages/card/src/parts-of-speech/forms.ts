import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import {
  ankiFieldHtmlToText,
  splitAtLineBreaks,
  textToAnkiFieldHtml,
} from '@anki-hebrew/anki/html.ts';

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
export type LabeledForm<Label extends string = string> = { label: Label; form: string };
export type FormsByLabel = ReadonlyMap<FormLabel, string>;

const FORM_LABELS = Object.keys(ABBREVIATIONS) as FormLabel[];

function toFormLabel(text: string): FormLabel | undefined {
  return FORM_LABELS.find((label) => label === text || ABBREVIATIONS[label] === text);
}

/** The `Forms` field: one `label: form` line each. A blank form is left out, not labelled. */
export function formsHtml(lines: readonly LabeledForm<FormLabel>[]): string {
  return lines
    .filter(({ form }) => form.trim() !== '')
    .map(({ label, form }) => `${label}: ${textToAnkiFieldHtml(form.trim())}`)
    .join('<br>');
}

/**
 * Each form in a `Forms` field by its label, as `formsHtml` wrote them. A line with any other label
 * or none is left out, and of a label on two lines, the first.
 */
export function formsByLabel(html: string): FormsByLabel {
  const lines = splitAtLineBreaks(html).flatMap((line): LabeledForm<FormLabel>[] => {
    // Unlike `formsFieldLines` in `word-forms.ts`, only labels like those `formsHtml` writes count,
    // since what this finds refills a part of speech's inputs, and a hand-typed line must not land
    // in one.
    const { label, form } = labeledLine(ankiFieldHtmlToText(line));
    const known = toFormLabel(label);
    return known === undefined ? [] : [{ label: known, form: form.trim() }];
  });
  return new Map(
    lines
      .filter(({ label }, index) => lines.findIndex((other) => other.label === label) === index)
      .map(({ label, form }) => [label, form]),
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

export function labeledLine(line: string): LabeledForm {
  const colon = line.indexOf(':');
  return colon === -1
    ? { label: '', form: line }
    : { label: line.slice(0, colon).trim(), form: line.slice(colon + 1) };
}
