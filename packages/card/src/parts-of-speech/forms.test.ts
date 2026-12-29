import { realField } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { type CardInputsDraft, emptyInputsDraft } from '../inputs.ts';
import {
  type FormLine,
  formsByLabel,
  formsHtml,
  formsOver,
  labeledForms,
  wordUsage,
} from './forms.ts';

describe('formsByLabel', () => {
  test('reads what formsHtml writes', () => {
    const lines: FormLine[] = [
      ['feminine', 'כַּלְבָּה'],
      ['masculine plural', 'כְּלָבִים & co'],
    ];
    expect([...formsByLabel(formsHtml(lines))]).toEqual(lines);
  });

  test('reads a line Anki’s editor spaced with &nbsp;', () => {
    expect(formsByLabel('feminine:&nbsp;חֲתוּלָה').get('feminine')).toBe('חֲתוּלָה');
  });

  test.each([
    ['pl', 'plural'],
    ['f', 'feminine'],
    ['m.pl', 'masculine plural'],
    ['f.pl', 'feminine plural'],
    ['pres', 'present'],
    ['fut', 'future'],
  ])('reads the abbreviation %s as %s', (abbreviation, label) => {
    expect([...formsByLabel(`${abbreviation}: x`)]).toEqual([[label, 'x']]);
  });

  test('leaves out a line with no label, or one the inputs don’t write', () => {
    expect([...formsByLabel('כְּלָבִים<br>before a noun: שְׁנֵי<br>plural: דָּגִים')]).toEqual([
      ['plural', 'דָּגִים'],
    ]);
  });

  test('keeps the first of a label given twice', () => {
    expect(formsByLabel('plural: דָּגִים<br>pl: דָּגוֹת').get('plural')).toBe('דָּגִים');
  });

  test('is empty for a blank field', () => {
    expect(formsByLabel('').size).toBe(0);
  });
});

describe('formsOver', () => {
  const held = realField('חתול', 'Forms');

  test('keeps the abbreviated labels Anki holds when no form changed', () => {
    const forms = 'feminine: חֲתוּלָה<br>masculine plural: חֲתוּלִים<br>feminine plural: חֲתוּלוֹת';
    expect(formsOver(held, forms)).toBe(held);
  });

  test('spells out every label once a form changes', () => {
    const forms = 'feminine: חֲתוּלָה<br>masculine plural: חֲתוּלִים';
    expect(formsOver(held, forms)).toBe(forms);
  });

  test('drops a line the inputs don’t write', () => {
    expect(formsOver('before a noun: שְׁנֵי<br>pl: דָּגִים', 'plural: דָּגִים')).toBe('plural: דָּגִים');
  });
});

describe('labeledForms', () => {
  const blank = emptyInputsDraft();

  function inputsFor(partOfSpeech: CardInputsDraft['partOfSpeech']): CardInputsDraft {
    return {
      ...blank,
      partOfSpeech,
      noun: { ...blank.noun, plural: 'כְּלָבִים', feminine: ' כַּלְבָּה ', femininePlural: 'כְּלָבוֹת' },
      verb: { ...blank.verb, pastPointed: 'הָלַךְ', present: 'הוֹלֵךְ', future: 'יֵלֵךְ' },
      adjective: { feminine: 'גְּדוֹלָה', masculinePlural: 'גְּדוֹלִים', femininePlural: 'גְּדוֹלוֹת' },
    };
  }

  test.each([
    [
      'noun',
      [
        { label: 'plural', form: 'כְּלָבִים' },
        { label: 'feminine', form: 'כַּלְבָּה' },
        { label: 'feminine plural', form: 'כְּלָבוֹת' },
      ],
    ],
    [
      'verb',
      [
        { label: 'past (he)', form: 'הָלַךְ' },
        { label: 'present (he)', form: 'הוֹלֵךְ' },
        { label: 'future (he)', form: 'יֵלֵךְ' },
      ],
    ],
    [
      'adjective',
      [
        { label: 'feminine', form: 'גְּדוֹלָה' },
        { label: 'masculine plural', form: 'גְּדוֹלִים' },
        { label: 'feminine plural', form: 'גְּדוֹלוֹת' },
      ],
    ],
    ['adverb', []],
    ['phrase', []],
    [undefined, []],
  ] as const)('labels a %s’s forms, trimmed', (partOfSpeech, forms) => {
    expect(labeledForms(inputsFor(partOfSpeech), 'me: לְפָנַי')).toEqual(forms);
  });

  test('leaves out a blank form', () => {
    const inputs = {
      ...inputsFor('noun'),
      noun: { ...blank.noun, plural: 'כְּלָבִים', feminine: ' ' },
    };
    expect(labeledForms(inputs, '')).toEqual([{ label: 'plural', form: 'כְּלָבִים' }]);
  });

  describe.each(['preposition', 'other'] as const)('for a %s', (partOfSpeech) => {
    test('labels each line of Forms by its own label', () => {
      expect(
        labeledForms(inputsFor(partOfSpeech), 'me: לְפָנַי\nbefore a noun:  שְׁנֵי \n\nus:'),
      ).toEqual([
        { label: 'me', form: 'לְפָנַי' },
        { label: 'before a noun', form: 'שְׁנֵי' },
      ]);
    });

    test('gives a line with no label a blank one', () => {
      expect(labeledForms(inputsFor(partOfSpeech), 'לְפָנַי')).toEqual([{ label: '', form: 'לְפָנַי' }]);
    });
  });
});

describe('wordUsage', () => {
  const ledaber: CardInputsDraft = {
    ...emptyInputsDraft(),
    word: 'לדבר',
    wordPointed: 'לְדַבֵּר',
    partOfSpeech: 'verb',
    root: 'ד.ב.ר',
    verb: { ...emptyInputsDraft().verb, present: 'מְדַבֵּר' },
  };

  test('gives the word, pointed and not, its other forms, and a verb’s root', () => {
    expect(wordUsage(ledaber, '')).toEqual({
      forms: ['לדבר', 'לְדַבֵּר', 'מְדַבֵּר'],
      root: 'ד־ב־ר',
    });
  });

  test.each(['noun', 'adjective'] as const)('leaves out a %s’s root', (partOfSpeech) => {
    expect(wordUsage({ ...ledaber, partOfSpeech }, '').root).toBeUndefined();
  });

  test('takes a preposition’s forms from the Forms field', () => {
    const lifnei = { ...emptyInputsDraft(), word: 'לפני', partOfSpeech: 'preposition' } as const;
    expect(wordUsage(lifnei, 'me: לְפָנַי').forms).toEqual(['לפני', '', 'לְפָנַי']);
  });
});
