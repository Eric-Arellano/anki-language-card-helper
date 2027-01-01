import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import type { EntryPick } from '../entry/entry-pick.ts';
import type { PrefillChoices } from '../entry/prefill.ts';
import type { CardInputsDraft } from '../inputs.ts';
import { labeledForms } from '../word-forms.ts';
import { type GrammarForm, shownForms, shownRoot } from './forms.ts';

/** One thing that the summary says of the word, under its own label. */
export type GrammarFact = { label: string } & (
  | { kind: 'english' | 'hebrew'; text: string }
  // Something that most words of its kind have.
  | { kind: 'blank' }
  // Blank because Wiktionary lists several, for the learner to choose from.
  | { kind: 'unchosen' }
  // Blank because the learner wants none of those.
  | { kind: 'declined' }
);

type Offers = Pick<EntryPick, 'choices' | 'declinedForms'>;

const GENDERS = {
  m: 'Masculine',
  f: 'Feminine',
  mf: 'Masculine or feminine',
} satisfies Record<Gender, string>;

function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

function english(label: string, text: string): GrammarFact {
  return { label, kind: 'english', text };
}

function formFact(
  { key, name, value, offered }: GrammarForm,
  { declinedForms }: Offers,
): GrammarFact {
  const label = capitalized(name.one);
  if (value.trim() !== '') return { label, kind: 'hebrew', text: value.trim() };
  if (offered.length <= 1) return { label, kind: 'blank' };
  return { label, kind: declinedForms.includes(key) ? 'declined' : 'unchosen' };
}

function isBlank({ kind }: GrammarFact): boolean {
  return kind === 'blank';
}

// Filled niqqud is in the page's headline already.
function blankNiqqud({ wordPointed }: CardInputsDraft, choices: PrefillChoices): GrammarFact[] {
  if (wordPointed.trim() !== '') return [];
  return choices.infinitives === undefined
    ? [{ label: 'Niqqud', kind: 'blank' }]
    : [{ label: 'Infinitive', kind: 'unchosen' }];
}

function factsAfterNiqqud(
  inputs: CardInputsDraft,
  formsField: string,
  offers: Offers,
): GrammarFact[] {
  const forms = shownForms(inputs, offers.choices).map((form) => formFact(form, offers));
  switch (inputs.partOfSpeech) {
    case 'noun': {
      const { gender, pluralOnly } = inputs.noun;
      // Most nouns have a plural, but few have a feminine.
      const shown = forms.filter((fact, index) => index === 0 || !isBlank(fact));
      return [
        ...(gender === undefined ? [] : [english('Gender', GENDERS[gender])]),
        ...(pluralOnly ? [english('Plural', 'Only plural')] : shown),
      ];
    }
    case 'verb':
      return [
        ...(inputs.verb.binyan === undefined ? [] : [english('Binyan', inputs.verb.binyan)]),
        // A verb is learned with its root. A noun's or an adjective's is only among the fields.
        ...shownRoot(inputs, offers.choices)
          .map((form) => formFact(form, offers))
          .filter((fact) => !isBlank(fact)),
        ...forms,
      ];
    case 'adjective':
      return forms;
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other':
    case undefined:
      return labeledForms(inputs, formsField).map(({ label, form }) => ({
        label,
        kind: 'hebrew',
        text: form,
      }));
  }
}

/**
 * What sums up the grammar, or nothing until the word has a part of speech. It names a blank only
 * where most words of its kind have something, which is how a learner notices one that Wiktionary
 * lacks.
 */
export function grammarSummary(
  inputs: CardInputsDraft,
  formsField: string,
  offers: Offers,
): GrammarFact[] {
  const { partOfSpeech } = inputs;
  if (partOfSpeech === undefined) return [];
  return [
    english('Part of speech', capitalized(partOfSpeech)),
    ...blankNiqqud(inputs, offers.choices),
    ...factsAfterNiqqud(inputs, formsField, offers),
  ];
}
