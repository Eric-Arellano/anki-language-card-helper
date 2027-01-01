import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import { NO_CHOICES, prefillDraft } from '../entry/prefill.ts';
import { type CardInputsDraft, emptyInputsDraft } from '../inputs.ts';
import { grammarLine } from './line.ts';

/** The line as it reads, with each blank in brackets. */
function read(parts: ReturnType<typeof grammarLine>): string {
  return parts
    .map((part) => {
      if (part.kind === 'blank') return `[${part.text}]`;
      return part.hebrew === undefined ? part.text : `${part.text} ${part.hebrew}`;
    })
    .join(' · ');
}

function lineFor(entry: DictionaryEntry, change: Partial<CardInputsDraft> = {}): string {
  const { draft, choices } = prefillDraft(emptyInputsDraft(), entry);
  return read(grammarLine({ ...draft, ...change }, '', choices));
}

describe('grammarLine', () => {
  test.each([
    ['a noun', realEntry('ספר', 'noun'), 'Noun · masculine · plural סְפָרִים'],
    ['a noun that is only plural', realEntry('מים', 'noun'), 'Noun · masculine · only plural'],
    [
      'a noun with a feminine',
      realEntry('כלב', 'noun'),
      'Noun · masculine · plural כְּלָבִים · feminine כַּלְבָּה · feminine plural כְּלָבוֹת',
    ],
    [
      'a noun without a plural',
      realEntry('ספר', 'noun', 'סַפָּר'),
      'Noun · masculine · [no plural listed]',
    ],
    ['a noun with two plurals', realEntry('כנף', 'noun'), 'Noun · feminine · [no plural chosen]'],
    [
      'a verb',
      realEntry('חיכה', 'verb'),
      "Verb · pi'el · root ח־כ־ה · past חִכָּה · present מְחַכֶּה · future יְחַכֶּה",
    ],
    [
      'a verb without an infinitive',
      realEntry('דובר', 'verb'),
      "Verb · pu'al · root ד־ב־ר · present מְדֻבָּר · future יְדֻבַּר",
    ],
    [
      'a verb with two infinitives',
      realEntry('אמר', 'verb'),
      "Verb · [no infinitive chosen] · pa'al · root א־מ־ר · past אָמַר · present אוֹמֵר · future יֹאמַר",
    ],
    [
      'an adjective',
      realEntry('גדול', 'adjective'),
      'Adjective · feminine גְּדוֹלָה · masculine plural גְּדוֹלִים · feminine plural גְּדוֹלוֹת',
    ],
  ])('sums up %s', (_, entry, line) => {
    expect(lineFor(entry)).toBe(line);
  });

  test('names missing niqqud, but not a missing root', () => {
    expect(lineFor(realEntry('דובר', 'verb'), { wordPointed: ' ', root: '' })).toBe(
      "Verb · [no niqqud] · pu'al · present מְדֻבָּר · future יְדֻבַּר",
    );
  });

  test('is only the part of speech for an adverb', () => {
    expect(lineFor(realEntry('ספר', 'noun'), { partOfSpeech: 'adverb' })).toBe('Adverb');
  });

  test('has the forms typed by hand for a preposition', () => {
    const inputs = {
      ...emptyInputsDraft(),
      word: 'של',
      wordPointed: 'שֶׁל',
      partOfSpeech: 'preposition' as const,
    };
    expect(read(grammarLine(inputs, 'my: שֶׁלִּי\nyour: שֶׁלְּךָ', NO_CHOICES))).toBe(
      'Preposition · my שֶׁלִּי · your שֶׁלְּךָ',
    );
  });

  test('is empty without a part of speech', () => {
    expect(grammarLine(emptyInputsDraft(), '', NO_CHOICES)).toEqual([]);
  });
});
