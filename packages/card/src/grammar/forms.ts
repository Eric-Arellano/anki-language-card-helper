import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import type { PrefillChoices } from '../entry/prefill.ts';
import type { CardInputsDraft } from '../inputs.ts';
import { ADJECTIVE_FORMS } from '../parts-of-speech/adjective.ts';
import { nounFormsShown } from '../parts-of-speech/noun.ts';
import { verbFormsShown } from '../parts-of-speech/verb.ts';

const NAMES = {
  plural: { one: 'plural', several: 'plurals' },
  feminine: { one: 'feminine', several: 'feminine forms' },
  masculinePlural: { one: 'masculine plural', several: 'masculine plurals' },
  femininePlural: { one: 'feminine plural', several: 'feminine plurals' },
  pastPointed: { one: 'past', several: 'past forms' },
  present: { one: 'present', several: 'present forms' },
  future: { one: 'future', several: 'future forms' },
  root: { one: 'root', several: 'roots' },
} as const;

export type GrammarFormKey = keyof typeof NAMES;

/** An optional part of the grammar, as the learner sees it. */
export type GrammarForm = {
  key: GrammarFormKey;
  name: (typeof NAMES)[GrammarFormKey];
  value: string;
  // What Wiktionary offers beside it.
  offered: readonly string[];
  /** The inputs with `value` in its place. */
  filledWith: (value: string) => CardInputsDraft;
};

/** The forms that the word's part of speech shows, blank or not, in the order of their inputs. */
export function shownForms(inputs: CardInputsDraft, choices: PrefillChoices): GrammarForm[] {
  const { noun, verb, adjective } = inputs;
  switch (inputs.partOfSpeech) {
    case 'noun':
      return nounFormsShown(noun).map((key) => ({
        key,
        name: NAMES[key],
        value: noun[key],
        offered: choices.noun[key] ?? [],
        filledWith: (value) => ({ ...inputs, noun: { ...noun, [key]: value } }),
      }));
    case 'verb':
      return verbFormsShown(verb).map((key) => ({
        key,
        name: NAMES[key],
        value: verb[key],
        offered: choices.verb[key] ?? [],
        filledWith: (value) => ({ ...inputs, verb: { ...verb, [key]: value } }),
      }));
    case 'adjective':
      return ADJECTIVE_FORMS.map((key) => ({
        key,
        name: NAMES[key],
        value: adjective[key],
        offered: choices.adjective[key] ?? [],
        filledWith: (value) => ({ ...inputs, adjective: { ...adjective, [key]: value } }),
      }));
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other':
    case undefined:
      return [];
  }
}

/** The root, for a part of speech that shows one. */
export function shownRoot(inputs: CardInputsDraft, choices: PrefillChoices): GrammarForm[] {
  const { partOfSpeech, root } = inputs;
  if (partOfSpeech !== 'noun' && partOfSpeech !== 'verb' && partOfSpeech !== 'adjective') return [];
  return [
    {
      key: 'root',
      name: NAMES.root,
      value: formatRoot(root) ?? root,
      offered: choices.root ?? [],
      filledWith: (value) => ({ ...inputs, root: value }),
    },
  ];
}
