import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import type { CardInputsDraft } from '@anki-hebrew/card/inputs.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings/filled.ts';
import { isRareSense } from '@anki-hebrew/card/meanings/rare-senses.ts';
import { wordUsage } from '@anki-hebrew/card/word-forms.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import { toDefectiveKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { usageRanges } from '@anki-hebrew/hebrew/usage.ts';
import type { Graded } from '../graded.ts';
import type { SuggestCase } from './cases.ts';

// A backstop, since a word that only starts with the letter passes too, like לא for ל. The verb itself
// doesn't count, or the ל of its infinitive would.
function showsPreposition(
  { hebrew }: Example,
  preposition: GovernedPreposition,
  inputs: CardInputsDraft,
): boolean {
  const withoutVerb = usageRanges(hebrew, wordUsage(inputs, '')).reduceRight(
    (text, { start, end }) => `${text.slice(0, start)}${text.slice(end)}`,
    hebrew,
  );
  return usageRanges(withoutVerb, { forms: [preposition] }).length > 0;
}

function isAlike(a: Example, b: Example): boolean {
  function keys({ hebrew, english }: Example): [string, string] {
    const [he, en] = [hebrew, english].map((text) => text.replace(/[^\p{L}\p{N} ]/gu, '').trim());
    return [toDefectiveKey(he ?? ''), (en ?? '').toLowerCase()];
  }
  const [hebrew, english] = keys(a);
  const [otherHebrew, otherEnglish] = keys(b);
  return hebrew === otherHebrew || english === otherEnglish;
}

/** What a rule can say is wrong with the examples `written` for a word that already had `held`. */
export function exampleProblems(
  name: string,
  inputs: CardInputsDraft,
  { held, written }: { held: readonly Example[]; written: readonly Example[] },
): string[] {
  if (written.length === 0) return [`NO EXAMPLES ${name}`];
  const all = [...held, ...written];
  const everyday = filledMeanings(inputs.meanings).filter(({ english }) => !isRareSense(english));
  const prepositions =
    inputs.partOfSpeech === 'verb'
      ? [...new Set(everyday.map(({ preposition }) => preposition))]
      : [];
  return [
    ...examplesWithoutWord({ examples: written, inputs, formsField: '' }).map(
      (index) => `WITHOUT WORD ${name}: ${written[index]?.hebrew}`,
    ),
    ...prepositions.flatMap((preposition) =>
      preposition === undefined ||
      preposition === 'none' ||
      all.some((example) => showsPreposition(example, preposition, inputs))
        ? []
        : [`NOT SHOWN ${name}: ${preposition}`],
    ),
    ...all.flatMap((example, index) =>
      all.slice(0, index).some((earlier) => isAlike(earlier, example))
        ? [`ALIKE ${name}: ${example.hebrew} | ${example.english}`]
        : [],
    ),
  ];
}

export function exampleLines(examples: readonly Example[]): string[] {
  return examples.map(({ hebrew, english }) => `  ${hebrew} | ${english}`);
}

// Whether the examples sound natural is for a person to read.
export function gradeSuggestions(
  { name, inputs, request }: SuggestCase,
  { examples = [] }: Suggestions,
): Graded {
  return {
    problems: exampleProblems(name, inputs, { held: request.examples, written: examples }),
    lines: [`${name}:`, ...exampleLines(examples)],
  };
}
