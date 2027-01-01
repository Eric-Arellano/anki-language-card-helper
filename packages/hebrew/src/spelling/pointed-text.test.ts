import { describe, expect, test } from 'vitest';
import {
  includesPointedText,
  isSamePointedText,
  isSameReading,
  uniquePointedText,
} from './pointed-text.ts';

describe('isSameReading', () => {
  test.each([
    ['a meteg', 'סֵ\u05BDפֶר', 'סֵפֶר'],
    ['cantillation', `בְּרֵאשִׁ${String.fromCodePoint(0x596)}ית`, 'בְּרֵאשִׁית'],
    ['a rafe', 'כָּתַב\u05BF', 'כָּתַב'],
    ['a holam haser', 'עָו\u05BAן', 'עָוֹן'],
    ['a qamats qatan', 'ח\u05C7כְמָה', 'חָכְמָה'],
    ['a written holam', 'שָׁחוֹר', 'שָׁחֹר'],
    ['a written shuruk', 'שׁוּלְחָן', 'שֻׁלְחָן'],
    ['a written hiriq', 'דִּיבֵּר', 'דִּבֵּר'],
    ['a written tsere', 'טְרֵיפָה', 'טְרֵפָה'],
    ['the order of a letter’s marks', 'ס\u05B7פ\u05BC\u05B8ר', 'סַפָּר'],
    ['a direction control', 'סֵפֶר\u200F', 'סֵפֶר'],
    ['a space after it', 'סֵפֶר ', 'סֵפֶר'],
  ])('takes two pointings apart only by %s as one reading', (_, a, b) => {
    expect(isSameReading(a, b)).toBe(true);
  });

  test.each([
    ['a vowel', 'סֵפֶר', 'סְפָר'],
    ['a dagesh', 'סַפָּר', 'סַפָר'],
    ['a shin dot', 'שָׂם', 'שָׁם'],
    ['a consonantal ו', 'עִוֵּר', 'עִיר'],
    ['a consonantal י', 'חַיִל', 'חַל'],
  ])('tells two pointings apart by %s', (_, a, b) => {
    expect(isSameReading(a, b)).toBe(false);
  });
});

describe('isSamePointedText', () => {
  // בָּ with its qamats and dagesh in either order.
  const qamatsFirst = String.fromCodePoint(0x5d1, 0x5b8, 0x5bc);
  const dageshFirst = String.fromCodePoint(0x5d1, 0x5bc, 0x5b8);

  test('ignores the order of combining marks', () => {
    expect(qamatsFirst).not.toBe(dageshFirst);
    expect(isSamePointedText(qamatsFirst, dageshFirst)).toBe(true);
  });

  test('tells different points apart', () => {
    expect(isSamePointedText('טוֹב', 'טוּב')).toBe(false);
  });
});

describe('uniquePointedText', () => {
  // בָּ with its qamats and dagesh in either order.
  const qamatsFirst = String.fromCodePoint(0x5d1, 0x5b8, 0x5bc);
  const dageshFirst = String.fromCodePoint(0x5d1, 0x5bc, 0x5b8);

  test('keeps the first spelling of text that differs only in the order of marks', () => {
    expect(uniquePointedText([qamatsFirst, 'טוֹב', dageshFirst])).toEqual([qamatsFirst, 'טוֹב']);
  });
});

describe('includesPointedText', () => {
  // בָּ with its qamats and dagesh in either order.
  const qamatsFirst = String.fromCodePoint(0x5d1, 0x5b8, 0x5bc);
  const dageshFirst = String.fromCodePoint(0x5d1, 0x5bc, 0x5b8);

  test('ignores the order of combining marks', () => {
    expect(includesPointedText(`${qamatsFirst}תִּים טוֹבִים`, `${dageshFirst}תִּים`)).toBe(true);
  });

  test('tells different points apart', () => {
    expect(includesPointedText('שָׁנִים טוֹבוֹת', 'שָׁנוֹת')).toBe(false);
  });
});
