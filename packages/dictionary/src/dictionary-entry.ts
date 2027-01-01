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
import type { DictionaryEntry, FeminineDefinition } from './types.ts';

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
    case 'noun': {
      const counterparts = facts.feminines.map((feminine) => ({
        feminine,
        entries: counterpartEntries(counterpartRows, lemma, feminine),
      }));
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
            ...counterparts.flatMap(({ entries }) =>
              entries.flatMap((entry) => entry.facts.plurals),
            ),
          ]),
          feminineDefinitions: counterparts.flatMap(feminineDefinition),
        },
      };
    }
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

// The entries of `masculine`'s `feminine`, which hold what the masculine's own entry almost never does:
// the feminine's plural, and what it means. Each names this noun in its `m`. `חתולה` has two entries,
// and only `חֲתוּלָה` names `חָתוּל`.
function counterpartEntries(
  counterpartRows: readonly IndexRow[],
  { pointed }: IndexedEntry,
  feminine: string,
): IndexedEntry[] {
  if (pointed === null) return [];
  return entriesWithKey(counterpartRows, 'key', toLookupKey(feminine)).filter(
    (entry) =>
      entry.pos === 'noun' &&
      entry.facts.masculines.some((named) => isSamePointedText(named, pointed)),
  );
}

// None where its entries start with different definitions, since only the learner knows which they mean.
function feminineDefinition({
  feminine,
  entries,
}: {
  feminine: string;
  entries: readonly IndexedEntry[];
}): FeminineDefinition[] {
  const [definition, ...others] = new Set(
    entries.flatMap(({ facts }) => facts.glosses.slice(0, 1)),
  );
  return definition === undefined || others.length > 0 ? [] : [{ feminine, definition }];
}
