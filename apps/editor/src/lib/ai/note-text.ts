// A note as Claude reads it when it checks one. Only its text is sent, never its images or audio.

import { ankiFieldHtmlToText, splitAtLineBreaks } from '@anki-hebrew/anki/html.ts';
import { FIELDS, type FieldKey, type FieldValues } from '@anki-hebrew/anki/note-type.ts';
import { examplesFromHtml, isBlankExample } from '@anki-hebrew/card/examples.ts';
import { meaningsFromHtml } from '@anki-hebrew/card/meanings/html.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { verbMeaningLines } from './verb-prepositions.ts';

// The note's fields as Anki will hold them, as HTML. Claude is sent only their text.
export type CheckRequest = { partOfSpeech: PartOfSpeech; fields: FieldValues };

// What Claude reads, in the order a card shows them. `Answer` stays out, since it is
// `Answer pointed` without niqqud, for the card to check a typed answer.
const SENT_FIELDS = [
  'word',
  'wordPointed',
  'answerPointed',
  'meanings',
  'gender',
  'binyan',
  'root',
  'forms',
  'readingHint',
  'trickyForm1Prompt',
  'trickyForm1Answer',
  'trickyForm2Prompt',
  'trickyForm2Answer',
  'examples',
  'comments',
] as const satisfies readonly FieldKey[];

const GENDER_NAMES: Record<string, string> = { m: 'masculine', f: 'feminine', mf: 'both' };

// A verb's meanings as every prompt shows them, since the card's pill would otherwise run into the
// English as `to look after עַל`.
function fieldText(key: FieldKey, html: string, partOfSpeech: PartOfSpeech): string {
  if (key === 'meanings' && partOfSpeech === 'verb') {
    return verbMeaningLines(meaningsFromHtml(html));
  }
  return splitAtLineBreaks(html)
    .map(ankiFieldHtmlToText)
    .filter((line) => line !== '')
    .join('\n');
}

/** Each sent field's text as Claude reads it, a line per line, leaving out the blank ones. */
export function fieldTexts({
  partOfSpeech,
  fields,
}: CheckRequest): Partial<Record<FieldKey, string>> {
  return Object.fromEntries(
    SENT_FIELDS.flatMap((key) => {
      const text = fieldText(key, fields[key] ?? '', partOfSpeech);
      return text === '' ? [] : [[key, text]];
    }),
  );
}

// An example a pair of labelled lines, so which text is the Hebrew and which its English never
// rests on reading a dash in a line that switches direction.
function examplesBlock(html: string): string {
  const lines = examplesFromHtml(html)
    .filter((example) => !isBlankExample(example))
    .flatMap(({ hebrew, english }) => [
      `  - Hebrew: ${hebrew}`,
      ...(english === '' ? [] : [`    English: ${english}`]),
    ]);
  return [`${FIELDS.examples.name}:`, ...lines].join('\n');
}

function fieldBlock(key: FieldKey, text: string): string {
  const value = key === 'gender' ? `${text} (${GENDER_NAMES[text] ?? text})` : text;
  return value.includes('\n')
    ? `${FIELDS[key].name}:\n${value
        .split('\n')
        .map((line) => `  ${line}`)
        .join('\n')}`
    : `${FIELDS[key].name}: ${value}`;
}

/** The whole note as the prompt shows it, a field after another. */
export function noteText({ partOfSpeech, fields }: CheckRequest): string {
  const texts = fieldTexts({ partOfSpeech, fields });
  return [
    `Part of speech: ${partOfSpeech}`,
    ...SENT_FIELDS.flatMap((key) => {
      const text = texts[key];
      if (text === undefined) return [];
      return [key === 'examples' ? examplesBlock(fields.examples ?? '') : fieldBlock(key, text)];
    }),
  ].join('\n');
}
