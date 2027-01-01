import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import type { PrefillChoices } from '../entry/prefill.ts';
import type { CardInputsDraft } from '../inputs.ts';
import { labeledForms } from '../word-forms.ts';
import { type GrammarForm, shownForms, shownRoot } from './forms.ts';

export type GrammarLinePart =
  | { kind: 'filled'; text: string; hebrew?: string }
  // Something that most words of its kind have.
  | { kind: 'blank'; text: string };

const GENDERS = {
  m: 'masculine',
  f: 'feminine',
  mf: 'masculine or feminine',
} satisfies Record<Gender, string>;

function filled(text: string, hebrew?: string): GrammarLinePart {
  return { kind: 'filled', text, ...(hebrew !== undefined && { hebrew }) };
}

function formPart({ name, value, offered }: GrammarForm): GrammarLinePart {
  if (value.trim() !== '') return filled(name.one, value.trim());
  return { kind: 'blank', text: `no ${name.one} ${offered.length > 1 ? 'chosen' : 'listed'}` };
}

function isFilled({ kind }: GrammarLinePart): boolean {
  return kind === 'filled';
}

function niqqudPart({ wordPointed }: CardInputsDraft, choices: PrefillChoices): GrammarLinePart[] {
  if (wordPointed.trim() !== '') return [];
  const isChoosing = choices.infinitives !== undefined;
  return [{ kind: 'blank', text: isChoosing ? 'no infinitive chosen' : 'no niqqud' }];
}

function partsAfterNiqqud(
  inputs: CardInputsDraft,
  formsField: string,
  choices: PrefillChoices,
): GrammarLinePart[] {
  const forms = shownForms(inputs, choices).map(formPart);
  switch (inputs.partOfSpeech) {
    case 'noun': {
      const { gender, pluralOnly } = inputs.noun;
      // Most nouns have a plural, but few have a feminine.
      const shown = forms.filter((part, index) => index === 0 || isFilled(part));
      return [
        ...(gender === undefined ? [] : [filled(GENDERS[gender])]),
        ...(pluralOnly ? [filled('only plural')] : shown),
      ];
    }
    case 'verb':
      return [
        ...(inputs.verb.binyan === undefined ? [] : [filled(inputs.verb.binyan)]),
        // A verb is learned with its root. A noun's or an adjective's is only among the fields.
        ...shownRoot(inputs, choices).map(formPart).filter(isFilled),
        ...forms,
      ];
    case 'adjective':
      return forms;
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other':
    case undefined:
      return labeledForms(inputs, formsField).map(({ label, form }) => filled(label, form));
  }
}

/**
 * The line that sums up the grammar, or nothing until the word has a part of speech. It names a blank
 * only where most words of its kind have something, which is how a learner notices one that Wiktionary
 * lacks.
 */
export function grammarLine(
  inputs: CardInputsDraft,
  formsField: string,
  choices: PrefillChoices,
): GrammarLinePart[] {
  const { partOfSpeech } = inputs;
  if (partOfSpeech === undefined) return [];
  return [
    filled(`${partOfSpeech.charAt(0).toUpperCase()}${partOfSpeech.slice(1)}`),
    ...niqqudPart(inputs, choices),
    ...partsAfterNiqqud(inputs, formsField, choices),
  ];
}
