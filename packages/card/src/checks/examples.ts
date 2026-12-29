import { usageRanges } from '@anki-hebrew/hebrew/usage.ts';
import type { Example } from '../examples.ts';
import { type CardInputsDraft, hebrewWord } from '../inputs.ts';
import { wordUsage } from '../word-forms.ts';

/** The index of each example whose Hebrew is filled but uses no form of the word. */
export function examplesWithoutWord({
  examples,
  inputs,
  formsField,
}: {
  examples: readonly Example[];
  inputs: CardInputsDraft;
  formsField: string;
}): number[] {
  if (hebrewWord(inputs).trim() === '') return [];
  const word = wordUsage(inputs, formsField);
  return examples.flatMap(({ hebrew }, index) =>
    hebrew.trim() === '' || usageRanges(hebrew, word).length > 0 ? [] : [index],
  );
}
