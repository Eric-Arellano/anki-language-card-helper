import { describe, expect, test } from 'vitest';
import { rootsWithoutRootbox } from './source-roots.ts';
import { fixtureLines, readFixtureLine } from './testing/fixture-entries.ts';

function rootsFound(...words: string[]) {
  const sources = words
    .flatMap(fixtureLines)
    .map(readFixtureLine)
    .map(({ word, pointed, facts, categoryRoots, conjugationRoots }) => ({
      pointed,
      word,
      etymologyNumber: facts.etymologyNumber,
      rootboxRoots: facts.roots,
      categoryRoots,
      conjugationRoots,
    }));
  return rootsWithoutRootbox(sources).map(({ pointed, etymologyNumber, roots }) => ({
    pointed,
    etymologyNumber,
    roots,
  }));
}

describe('rootsWithoutRootbox', () => {
  test('gives a category’s root to its whole section, and to no other section of the page', () => {
    expect(rootsFound('אב')).toEqual([
      { pointed: 'אָב', etymologyNumber: '1', roots: ['א־ב־ב'] },
      { pointed: 'אַב', etymologyNumber: '1', roots: ['א־ב־ב'] },
    ]);
  });

  test('leaves out an entry with a rootbox', () => {
    expect(rootsFound('הוציא')).toEqual([]);
  });

  test('leaves out an entry with no root anywhere', () => {
    expect(rootsFound('שמים')).toEqual([]);
  });

  test.each([
    ['takes the stem where there is no category', 'דיבר', ['ד־ב־ר']],
    ['lists a root once that both name', 'השתמש', ['ש־מ־ש']],
    ['takes only the category over a stem spelling its י with ו', 'נולד', ['י־ל־ד']],
    ['offers both a category and a stem that disagrees with it', 'קעקע', ['ק־ו־ע', 'ק־ע־ק־ע']],
  ])('%s', (_, word, roots) => {
    expect(rootsFound(word).map((entry) => entry.roots)).toEqual([roots]);
  });
});
