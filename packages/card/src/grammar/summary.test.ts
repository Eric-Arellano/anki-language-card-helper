import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import { NO_CHOICES, prefillDraft } from '../entry/prefill.ts';
import { type CardInputsDraft, emptyInputsDraft } from '../inputs.ts';
import { grammarSummary } from './summary.ts';

const NO_OFFERS = { choices: NO_CHOICES, declinedForms: [] };

/** Each fact as its label and text, with what has none in brackets. */
function read(facts: ReturnType<typeof grammarSummary>): string[] {
  return facts.map((fact) =>
    'text' in fact ? `${fact.label}: ${fact.text}` : `${fact.label} [${fact.kind}]`,
  );
}

function summaryOf(entry: DictionaryEntry, change: Partial<CardInputsDraft> = {}): string[] {
  const { draft, choices } = prefillDraft(emptyInputsDraft(), entry);
  return read(grammarSummary({ ...draft, ...change }, '', { choices, declinedForms: [] }));
}

describe('grammarSummary', () => {
  test.each([
    [
      'a noun',
      realEntry('ספר', 'noun'),
      ['Part of speech: Noun', 'Gender: Masculine', 'Plural: סְפָרִים'],
    ],
    [
      'a noun that is only plural',
      realEntry('מים', 'noun'),
      ['Part of speech: Noun', 'Gender: Masculine', 'Plural: Only plural'],
    ],
    [
      'a noun with a feminine',
      realEntry('כלב', 'noun'),
      [
        'Part of speech: Noun',
        'Gender: Masculine',
        'Plural: כְּלָבִים',
        'Feminine: כַּלְבָּה',
        'Feminine plural: כְּלָבוֹת',
      ],
    ],
    [
      'a noun without a plural',
      realEntry('ספר', 'noun', 'סַפָּר'),
      ['Part of speech: Noun', 'Gender: Masculine', 'Plural [blank]'],
    ],
    [
      'a noun with two plurals',
      realEntry('כנף', 'noun'),
      ['Part of speech: Noun', 'Gender: Feminine', 'Plural [unchosen]'],
    ],
    [
      'a verb',
      realEntry('חיכה', 'verb'),
      [
        'Part of speech: Verb',
        "Binyan: pi'el",
        'Root: ח־כ־ה',
        'Past: חִכָּה',
        'Present: מְחַכֶּה',
        'Future: יְחַכֶּה',
      ],
    ],
    [
      'a verb without an infinitive',
      realEntry('דובר', 'verb'),
      ['Part of speech: Verb', "Binyan: pu'al", 'Root: ד־ב־ר', 'Present: מְדֻבָּר', 'Future: יְדֻבַּר'],
    ],
    [
      'a verb with two infinitives',
      realEntry('אמר', 'verb'),
      [
        'Part of speech: Verb',
        'Infinitive [unchosen]',
        "Binyan: pa'al",
        'Root: א־מ־ר',
        'Past: אָמַר',
        'Present: אוֹמֵר',
        'Future: יֹאמַר',
      ],
    ],
    [
      'a verb with two roots',
      realEntry('קעקע', 'verb'),
      [
        'Part of speech: Verb',
        "Binyan: pi'el",
        'Root [unchosen]',
        'Past: קִעְקֵעַ',
        'Present: מְקַעְקֵעַ',
        'Future: יְקַעְקֵעַ',
      ],
    ],
    [
      'an adjective',
      realEntry('גדול', 'adjective'),
      [
        'Part of speech: Adjective',
        'Feminine: גְּדוֹלָה',
        'Masculine plural: גְּדוֹלִים',
        'Feminine plural: גְּדוֹלוֹת',
      ],
    ],
  ])('sums up %s', (_, entry, summary) => {
    expect(summaryOf(entry)).toEqual(summary);
  });

  test('tells a plural that the learner wants none of from one not chosen yet', () => {
    const { draft, choices } = prefillDraft(emptyInputsDraft(), realEntry('כנף', 'noun'));
    expect(read(grammarSummary(draft, '', { choices, declinedForms: ['plural'] }))).toEqual([
      'Part of speech: Noun',
      'Gender: Feminine',
      'Plural [declined]',
    ]);
  });

  test('names missing niqqud, but not a missing root', () => {
    expect(summaryOf(realEntry('דובר', 'verb'), { wordPointed: ' ', root: '' })).toEqual([
      'Part of speech: Verb',
      'Niqqud [blank]',
      "Binyan: pu'al",
      'Present: מְדֻבָּר',
      'Future: יְדֻבַּר',
    ]);
  });

  test('is only the part of speech for an adverb', () => {
    expect(summaryOf(realEntry('ספר', 'noun'), { partOfSpeech: 'adverb' })).toEqual([
      'Part of speech: Adverb',
    ]);
  });

  test('has the forms typed by hand for a preposition', () => {
    const inputs = {
      ...emptyInputsDraft(),
      word: 'של',
      wordPointed: 'שֶׁל',
      partOfSpeech: 'preposition' as const,
    };
    expect(read(grammarSummary(inputs, 'my: שֶׁלִּי\nyour: שֶׁלְּךָ', NO_OFFERS))).toEqual([
      'Part of speech: Preposition',
      'my: שֶׁלִּי',
      'your: שֶׁלְּךָ',
    ]);
  });

  test('is empty without a part of speech', () => {
    expect(grammarSummary(emptyInputsDraft(), '', NO_OFFERS)).toEqual([]);
  });
});
