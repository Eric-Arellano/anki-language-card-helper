import { toBinyan } from '@anki-hebrew/hebrew/binyan.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { isSamePointedText, uniquePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { governedPreposition, nounGender, partOfSpeechOf } from './convert.ts';
import {
  entriesWithKey,
  type IndexedEntry,
  type IndexRow,
  type QueryEntries,
  rowsFiledUnder,
} from './entries.ts';
import type { DictionaryEntry } from './types.ts';

// `counterpartRows` are the index's rows for the lemmas' feminines.
function toDictionaryEntry(
  counterpartRows: readonly IndexRow[],
  lemma: IndexedEntry,
): DictionaryEntry {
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

export async function toDictionaryEntries(
  queryEntries: QueryEntries,
  lemmas: readonly IndexedEntry[],
): Promise<DictionaryEntry[]> {
  const counterpartRows = await rowsFiledUnder(
    queryEntries,
    'key',
    lemmas
      .filter((lemma) => partOfSpeechOf(lemma.pos) === 'noun' && lemma.pointed !== null)
      .flatMap((lemma) => lemma.facts.feminines.map(toLookupKey)),
  );
  return lemmas.map((lemma) => toDictionaryEntry(counterpartRows, lemma));
}

// A masculine noun almost never lists its feminine counterpart's plural: that is on the
// feminine's own entry, the one whose `m` names this noun. `חתולה` has two entries, and only
// `חֲתוּלָה` names `חָתוּל`.
function counterpartPlurals(
  counterpartRows: readonly IndexRow[],
  masculine: IndexedEntry,
): string[] {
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
