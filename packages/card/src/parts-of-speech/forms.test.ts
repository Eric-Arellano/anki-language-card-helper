import { realField } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { formsByLabel, formsHtml, formsOver } from './forms.ts';

describe('formsHtml', () => {
  test('writes each form on a line, trimmed and escaped, leaving out the blank', () => {
    expect(
      formsHtml([
        { label: 'feminine', form: ' דָּגָה ' },
        { label: 'masculine plural', form: ' ' },
        { label: 'feminine plural', form: '<b>' },
      ]),
    ).toBe('feminine: דָּגָה<br>feminine plural: &lt;b&gt;');
  });
});

describe('formsByLabel', () => {
  test('reads what formsHtml writes', () => {
    const html = formsHtml([
      { label: 'feminine', form: 'כַּלְבָּה' },
      { label: 'masculine plural', form: 'כְּלָבִים & co' },
    ]);
    expect([...formsByLabel(html)]).toEqual([
      ['feminine', 'כַּלְבָּה'],
      ['masculine plural', 'כְּלָבִים & co'],
    ]);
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
