import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { englishFit, englishKeysOf, lookUpEnglish } from './english.ts';
import { lookUp } from './lookup.ts';
import { buildFixtureIndex } from './testing/dictionary-index.ts';
import { localIndex } from './testing/local-index.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

async function titlesFor(...spellings: string[]): Promise<string[]> {
  return (await lookUpEnglish(spellings, localIndex(index))).map(({ title }) => title);
}

describe('englishKeysOf', () => {
  test('gives each sense, then what the definition mentions', () => {
    expect(englishKeysOf('medical doctor, physician')).toEqual([
      'medical doctor',
      'physician',
      'doctor',
    ]);
  });

  test('leaves out Hebrew that the definition quotes', () => {
    // Wiktionary's, for ם.
    expect(englishKeysOf('word-final form of מ; final mem')).toEqual(['final mem', 'mem']);
  });
});

describe('englishFit', () => {
  test.each([
    ['(by extension) nurse', 'nurse', 'sense'],
    ['To know (a fact).', 'to know', 'sense'],
    ['medical doctor, physician', 'Doctor', 'mention'],
    ['hard (difficult)', 'difficult', 'mention'],
    ['sister', 'nurse', undefined],
    ['sister', ' ', undefined],
  ])('“%s” gives “%s” as: %s', (definition, english, expected) => {
    expect(englishFit(definition, english)).toBe(expected);
  });
});

describe('lookUpEnglish', () => {
  test('answers with each lemma as a Hebrew lookup does', async () => {
    const { candidates } = await lookUp('כלב', localIndex(index));
    const found = await lookUpEnglish(['dog'], localIndex(index));
    expect(found.find(({ title }) => title === 'כלב')).toEqual(
      candidates.find(({ title }) => title === 'כלב'),
    );
  });

  test('finds a word by a whole sense, or by one that only mentions the English', async () => {
    expect(await titlesFor('doctor')).toEqual(['רופא', 'דוקטור']);
  });

  test('finds words by several spellings, each once', async () => {
    expect(await titlesFor('hard', 'difficult', 'tooth')).toEqual(['שן', 'קשה']);
  });

  test('finds only lemmas', async () => {
    // Not שולחנות, “plural indefinite form of שולחן: tables”.
    expect(await titlesFor('tables')).toEqual([]);
  });

  test('finds nothing for a blank or for Hebrew', async () => {
    expect(await titlesFor(' ')).toEqual([]);
    expect(await titlesFor('כלב')).toEqual([]);
  });
});
