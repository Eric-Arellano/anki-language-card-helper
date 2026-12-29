import { toBinyan } from '@anki-hebrew/hebrew/binyan.ts';
import {
  isSamePointedText,
  toLookupKey,
  uniquePointedText,
} from '@anki-hebrew/hebrew/normalize.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import { governedPreposition, nounGender, partOfSpeechOf } from './convert.ts';
import {
  type Entry,
  entriesWithKey,
  type IndexRow,
  type QueryEntries,
  rowsFiledUnder,
} from './entries.ts';
import type { DictionaryCandidate } from './types.ts';

// A form shared by many words, like a common possessive, shouldn't list them all.
const MAX_CANDIDATES = 12;

// `counterpartRows` are the index's rows for the lemmas' feminines.
function toCandidate(counterpartRows: readonly IndexRow[], lemma: Entry): DictionaryCandidate {
  const { facts } = lemma;
  const shared = {
    id: lemma.id,
    title: lemma.word,
    pointed: lemma.pointed ?? undefined,
    wiktionaryPartOfSpeech: lemma.pos,
    definitions: facts.glosses,
    roots: facts.roots,
    alternatives: facts.alternatives,
    ...(facts.etymologyNumber === undefined ? {} : { etymologyNumber: facts.etymologyNumber }),
  };
  const partOfSpeech = partOfSpeechOf(lemma.pos);
  switch (partOfSpeech) {
    case 'noun':
      return {
        ...shared,
        partOfSpeech,
        noun: {
          gender: nounGender(facts.genders),
          // A noun used in pairs, like `עַיִן`, may list only its dual, and one like `כָּנָף` a
          // plural too, `כְּנָפוֹת`, though the dual `כְּנָפַיִם` is what “wings” usually is.
          plurals: uniquePointedText([...facts.plurals, ...facts.duals]),
          feminineSingulars: facts.feminines,
          femininePlurals: uniquePointedText([
            ...facts.femininePlurals,
            ...counterpartPlurals(counterpartRows, lemma),
          ]),
        },
      };
    case 'verb':
      return {
        ...shared,
        partOfSpeech,
        verb: {
          binyan: facts.binyanCode === undefined ? undefined : toBinyan(facts.binyanCode),
          infinitives: facts.infinitives,
          presents: facts.presents,
          futures: facts.futures,
          femininePasts: facts.femininePasts,
          prepositions: [
            ...new Set(
              facts.prepositions.flatMap((text): GovernedPreposition[] => {
                const preposition = governedPreposition(text);
                return preposition === undefined ? [] : [preposition];
              }),
            ),
          ],
        },
      };
    case 'adjective':
      return {
        ...shared,
        partOfSpeech,
        adjective: {
          feminineSingulars: facts.feminines,
          masculinePlurals: facts.masculinePlurals,
          femininePlurals: facts.femininePlurals,
        },
      };
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other':
      return { ...shared, partOfSpeech };
  }
}

export async function toCandidates(
  queryEntries: QueryEntries,
  lemmas: readonly Entry[],
): Promise<DictionaryCandidate[]> {
  const shown = lemmas.slice(0, MAX_CANDIDATES);
  const counterpartRows = await rowsFiledUnder(
    queryEntries,
    'key',
    shown
      .filter((lemma) => partOfSpeechOf(lemma.pos) === 'noun' && lemma.pointed !== null)
      .flatMap((lemma) => lemma.facts.feminines.map(toLookupKey)),
  );
  return shown.map((lemma) => toCandidate(counterpartRows, lemma));
}

// A masculine noun almost never lists its feminine counterpart's plural: that is on the
// feminine's own entry, the one whose `m` names this noun. `חתולה` has two entries, and only
// `חֲתוּלָה` names `חָתוּל`.
function counterpartPlurals(counterpartRows: readonly IndexRow[], masculine: Entry): string[] {
  const { pointed } = masculine;
  if (pointed === null) return [];
  return masculine.facts.feminines.flatMap((feminine) =>
    entriesWithKey(counterpartRows, 'key', toLookupKey(feminine))
      .filter(
        (entry) =>
          entry.pos === 'noun' &&
          entry.facts.masculines.some((named) => isSamePointedText(named, pointed)),
      )
      .flatMap((entry) => entry.facts.plurals),
  );
}
