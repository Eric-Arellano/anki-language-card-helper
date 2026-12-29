// Fills the editor's inputs from the dictionary entry the human picked, never the fields those
// inputs compose. An input the entry gives one value fills with it; one it gives several stays
// blank, with the values offered as choices; one it gives none stays blank.
//
// Editing a note, `prefillBlanks` fills only what the note leaves blank instead.
//
// Meanings gain a line for each of the entry's definitions, for the human to choose from.

import type { DictionaryCandidate, DictionaryInfinitive } from '@anki-hebrew/dictionary/types.ts';
import { hasInfinitive } from '@anki-hebrew/hebrew/binyan.ts';
import { isSamePointedText, toDefectiveKey } from '@anki-hebrew/hebrew/normalize.ts';
import type { CardInputsDraft } from './inputs.ts';
import { withDefinitionsOffered } from './meanings/edit-list.ts';

type Choices<Inputs> = { [Key in keyof Inputs]?: NonNullable<Inputs[Key]>[] };

// Shaped like the inputs, so that a part of speech is never offered another's forms. Each list holds
// two or more values, except where `prefillBlanks` offers the one value a note already holds
// differently.
export type PrefillChoices = Choices<
  Pick<CardInputsDraft, 'word' | 'wordPointed' | 'partOfSpeech' | 'root'>
> & {
  // Each fills both `word` and `wordPointed`.
  infinitives?: DictionaryInfinitive[];
  // A gender comes with its `pluralOnly`, which is never offered alone.
  noun: Choices<Omit<CardInputsDraft['noun'], 'pluralOnly'>>;
  verb: Choices<CardInputsDraft['verb']>;
  adjective: Choices<CardInputsDraft['adjective']>;
};

export const NO_CHOICES: PrefillChoices = { noun: {}, verb: {}, adjective: {} };

export function prefillDraft(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  const { draft: filled, choices } = prefillForms(draft, candidate);
  const meanings = withDefinitionsOffered(draft.meanings, candidate.definitions);
  return { draft: { ...filled, meanings }, choices };
}

function prefillForms(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  // The page title is the dictionary's own unpointed spelling, so `ערים` typed becomes `עיר`.
  const word = { word: candidate.title, wordPointed: candidate.pointed ?? '' };
  switch (candidate.partOfSpeech) {
    case 'noun': {
      const { gender, plurals, feminineSingulars, femininePlurals } = candidate.noun;
      return {
        draft: {
          ...draft,
          ...word,
          partOfSpeech: 'noun',
          root: onlyValue(candidate.roots),
          noun: {
            gender: gender?.gender,
            pluralOnly: gender?.pluralOnly ?? false,
            plural: onlyValue(plurals),
            feminine: onlyValue(feminineSingulars),
            femininePlural: onlyValue(femininePlurals),
          },
        },
        choices: {
          ...NO_CHOICES,
          root: choicesAmong(candidate.roots),
          noun: {
            plural: choicesAmong(plurals),
            feminine: choicesAmong(feminineSingulars),
            femininePlural: choicesAmong(femininePlurals),
          },
        },
      };
    }
    case 'verb': {
      // The deck's verbs go by their infinitive, while the dictionary's go by the past 3ms, which
      // the note quizzes beside it: the past can't predict the infinitive, `הָלַךְ` → `לָלֶכֶת`,
      // nor the infinitive the past. The infinitive is what “to speak” asks for and what follows
      // “I want”. A pu'al or huf'al has none, so it goes by its past, as a noun goes by its title.
      // *Rejected: the past 3ms as the word, because over a quarter share their spelling with
      // another entry, like `כתב` with the noun, where under 1% of infinitives do.*
      const { binyan, infinitives, presents, futures } = candidate.verb;
      const verbForms = {
        binyan,
        pastPointed: candidate.pointed ?? '',
        present: onlyValue(presents),
        future: onlyValue(futures),
      };
      const choices: PrefillChoices = {
        ...NO_CHOICES,
        root: choicesAmong(candidate.roots),
        verb: { present: choicesAmong(presents), future: choicesAmong(futures) },
      };
      if (!hasInfinitive(binyan)) {
        return {
          draft: {
            ...draft,
            ...word,
            partOfSpeech: 'verb',
            root: onlyValue(candidate.roots),
            verb: { ...verbForms, pastUnpointed: '' },
          },
          choices,
        };
      }
      const infinitive = infinitives.length === 1 ? infinitives[0] : undefined;
      return {
        draft: {
          ...draft,
          word: infinitive === undefined ? '' : unpointedInfinitive(infinitive, draft.word),
          wordPointed: infinitive?.pointed ?? '',
          partOfSpeech: 'verb',
          root: onlyValue(candidate.roots),
          // The title is the dictionary's own spelling of the past.
          verb: { ...verbForms, pastUnpointed: candidate.title },
        },
        choices: { ...choices, infinitives: choicesAmong(infinitives) },
      };
    }
    case 'adjective': {
      const { feminineSingulars, masculinePlurals, femininePlurals } = candidate.adjective;
      return {
        draft: {
          ...draft,
          ...word,
          partOfSpeech: 'adjective',
          root: onlyValue(candidate.roots),
          adjective: {
            feminine: onlyValue(feminineSingulars),
            masculinePlural: onlyValue(masculinePlurals),
            femininePlural: onlyValue(femininePlurals),
          },
        },
        choices: {
          ...NO_CHOICES,
          root: choicesAmong(candidate.roots),
          adjective: {
            feminine: choicesAmong(feminineSingulars),
            masculinePlural: choicesAmong(masculinePlurals),
            femininePlural: choicesAmong(femininePlurals),
          },
        },
      };
    }
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other':
      return {
        draft: { ...draft, ...word, partOfSpeech: candidate.partOfSpeech },
        choices: NO_CHOICES,
      };
  }
}

/**
 * `prefillDraft` for a note being edited: an input the note already holds keeps its value, and
 * the entry's value, where it differs, becomes a choice beside it.
 */
export function prefillBlanks(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  const { draft: filled, choices } = prefillDraft(draft, candidate);
  const { word, wordPointed, partOfSpeech, root } = filled;
  const shared = fillBlanks(draft, { word, wordPointed, partOfSpeech, root }, choices);
  const { pluralOnly, ...nounInputs } = filled.noun;
  const noun = fillBlanks(draft.noun, nounInputs, choices.noun);
  const verb = fillBlanks(draft.verb, filled.verb, choices.verb);
  const adjective = fillBlanks(draft.adjective, filled.adjective, choices.adjective);
  return {
    draft: {
      ...filled,
      ...shared.inputs,
      noun: {
        ...noun.inputs,
        pluralOnly: draft.noun.gender === undefined ? pluralOnly : draft.noun.pluralOnly,
      },
      verb: verb.inputs,
      adjective: adjective.inputs,
    },
    choices: {
      ...shared.choices,
      // A verb's word and pointed word are its infinitive, which is offered as a pair, unless it has
      // none.
      ...(candidate.partOfSpeech === 'verb' &&
        hasInfinitive(candidate.verb.binyan) && {
          word: undefined,
          wordPointed: undefined,
          infinitives: infinitiveChoices(draft.wordPointed, candidate.verb.infinitives),
        }),
      noun: noun.choices,
      verb: verb.choices,
      adjective: adjective.choices,
    },
  };
}

// `filled`, except that an input that `held` fills keeps its value, and offers the one in `filled`
// where the two differ.
function fillBlanks<Inputs extends Record<string, string | undefined>>(
  held: NoInfer<Inputs>,
  filled: Inputs,
  choices: Choices<NoInfer<Inputs>>,
): { inputs: Inputs; choices: Choices<Inputs> } {
  const kept = Object.keys(filled).filter((key) => !isBlank(held[key]));
  const differing = kept.filter(
    (key) =>
      choices[key] === undefined &&
      !isBlank(filled[key]) &&
      !isSamePointedText(held[key] ?? '', filled[key] ?? ''),
  );
  return {
    inputs: { ...filled, ...Object.fromEntries(kept.map((key) => [key, held[key]])) },
    choices: { ...choices, ...Object.fromEntries(differing.map((key) => [key, [filled[key]]])) },
  };
}

function isBlank(value: string | undefined): boolean {
  return value === undefined || value.trim() === '';
}

function infinitiveChoices(
  held: string,
  infinitives: readonly DictionaryInfinitive[],
): DictionaryInfinitive[] | undefined {
  const differs =
    !isBlank(held) && infinitives.some(({ pointed }) => !isSamePointedText(held, pointed));
  return differs ? [...infinitives] : choicesAmong(infinitives);
}

// The human's spelling stands in for one the dictionary lacks, so long as it is this infinitive.
function unpointedInfinitive({ pointed, unpointed }: DictionaryInfinitive, typed: string): string {
  if (unpointed !== undefined) return unpointed;
  return toDefectiveKey(typed) === toDefectiveKey(pointed) ? typed.trim() : '';
}

function onlyValue(values: readonly string[]): string {
  return values.length === 1 ? (values[0] ?? '') : '';
}

function choicesAmong<T>(values: readonly T[]): T[] | undefined {
  return values.length > 1 ? [...values] : undefined;
}
