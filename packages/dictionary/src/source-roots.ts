// The roots of an entry, which its line can name in three places: a `he-rootbox`, a category and a
// conjugation's stem. All are joined with maqafs, without shin and sin dots.

import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import { toComparisonKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { uniquePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { type Sense, stringArg, type Template, templateNamed } from './source-line.ts';

// `he-rootbox` in the etymology holds the root joined (`שׁ־נ־ה`), and a blend's second one.
export function rootboxRoots(etymologyTemplates: readonly Template[]): string[] {
  const rootboxes = etymologyTemplates.filter((template) => template.name === 'he-rootbox');
  return storedRoots(
    rootboxes.flatMap((template) => [stringArg(template, '1'), stringArg(template, '2')]),
  );
}

export function categoryRoots(senses: readonly Sense[]): string[] {
  return uniquePointedText(
    senses.flatMap((sense) =>
      sense.categories.flatMap((category) => {
        const root = /^Hebrew terms belonging to the root (.+)$/.exec(category.name)?.[1];
        return root === undefined ? [] : storedRoots([root]);
      }),
    ),
  );
}

// `he-conj`'s second argument is the stem it conjugates, which is usually the root (`שׁמשׁ`) but
// not always: `וצא` for י־צ־א and `בני` for ב־נ־ה. A third argument means the stem is split across
// them for an irregular conjugation, and the second alone is then only its start, like `ק` for
// `קיווה`, so it says nothing.
export function conjugationRoots(inflectionTemplates: readonly Template[]): string[] {
  const conjugation = templateNamed(inflectionTemplates, 'he-conj');
  return stringArg(conjugation, '3') === undefined
    ? storedRoots([stringArg(conjugation, '2')])
    : [];
}

// A root category may add a sense label: `ע־ב־ר (pregnancy)`.
function storedRoots(roots: readonly (string | undefined)[]): string[] {
  return uniquePointedText(
    roots.flatMap((root) => {
      const formatted = formatRoot(toComparisonKey((root ?? '').replace(/\s*\(.*\)$/, '')));
      return formatted === undefined ? [] : [formatted];
    }),
  );
}

export type RootSources = {
  word: string;
  // A page with one etymology numbers none, so all its entries share the section without one.
  etymologyNumber: string | undefined;
  rootboxRoots: readonly string[];
  categoryRoots: readonly string[];
  conjugationRoots: readonly string[];
};

/**
 * The roots of each entry that has no `he-rootbox` but has a root elsewhere. It needs every entry
 * at once, since an entry's category may come on a later one.
 */
// kaikki gives an etymology section's categories to just one of its entries: the construct form
// `אַב` carries the root that belongs to `אָב`, "father". So a root category counts for every entry
// in its section, which is the entries with the same title and etymology number.
//
// A conjugation's stem isn't always the root, and it disagrees with the category on 46 verbs. A
// leading ו is how `he-conj` spells a י, so there the category wins: י־ל־ד, not `ולד`. Otherwise
// either may be right, since a category can name a word's origin instead, as ק־ו־ע does for
// `קעקע`, whose root is its stem. So both are offered.
export function rootsWithoutRootbox<Entry extends RootSources>(
  entries: readonly Entry[],
): (Entry & { roots: string[] })[] {
  const sections = Map.groupBy(entries, sectionOf);
  return entries
    .filter((entry) => entry.rootboxRoots.length === 0)
    .map((entry) => {
      const inCategories = (sections.get(sectionOf(entry)) ?? []).flatMap(
        (other) => other.categoryRoots,
      );
      const stems = entry.conjugationRoots.filter(
        (root) => inCategories.length === 0 || !root.startsWith('ו'),
      );
      return { ...entry, roots: [...new Set([...inCategories, ...stems])] };
    })
    .filter((entry) => entry.roots.length > 0);
}

function sectionOf({ word, etymologyNumber }: RootSources): string {
  return `${word}\n${etymologyNumber ?? ''}`;
}
