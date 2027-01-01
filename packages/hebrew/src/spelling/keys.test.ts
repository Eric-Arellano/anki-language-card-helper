import { describe, expect, test } from 'vitest';
import { spellsWord, toComparisonKey, toDefectiveKey, toLookupKey } from './keys.ts';

describe('toComparisonKey', () => {
  test('strips points', () => {
    expect(toComparisonKey('כֶּלֶב')).toBe('כלב');
    expect(toComparisonKey('לְדַבֵּר')).toBe('לדבר');
  });

  test('strips cantillation', () => {
    // Bereshit 1:1's first word, with its tipcha.
    expect(toComparisonKey(`בְּרֵאשִׁ${String.fromCodePoint(0x596)}ית`)).toBe('בראשית');
  });

  test('keeps the maqaf', () => {
    expect(toComparisonKey('ד־ב־ר')).toBe('ד־ב־ר');
  });

  test('folds geresh and gershayim with their ASCII stand-ins', () => {
    expect(toComparisonKey("ג'ירפה")).toBe('ג׳ירפה');
    expect(toComparisonKey('ג’ירפה')).toBe('ג׳ירפה');
    expect(toComparisonKey('צה"ל')).toBe('צה״ל');
    expect(toComparisonKey('צה״ל')).toBe('צה״ל');
  });

  test('collapses whitespace and &nbsp;', () => {
    expect(toComparisonKey('  בית&nbsp;ספר ')).toBe('בית ספר');
    expect(toComparisonKey(`בית${String.fromCodePoint(0xa0)}\t ספר`)).toBe('בית ספר');
  });

  test('strips direction controls', () => {
    expect(toComparisonKey('\u202Bהַרְשָׁאָה\u202C\u200F')).toBe('הרשאה');
  });

  test('reads a letter typed as one character with its dot', () => {
    expect(toComparisonKey('\uFB2Aלום')).toBe('שלום');
  });
});

describe('toLookupKey', () => {
  test('drops a maqaf at either end', () => {
    expect(toLookupKey('שְׁנַת־')).toBe('שנת');
    expect(toLookupKey('לְ־')).toBe('ל');
    expect(toLookupKey('מחשבי לוח ־')).toBe('מחשבי לוח');
  });

  test.each(['בֵּית־קָפֶה', 'בית קפה', 'בית-קפה', 'בֵּית ־קָפֶה'])(
    'joins the words of %s with a space',
    (compound) => {
      expect(toLookupKey(compound)).toBe('בית קפה');
    },
  );
});

describe('toDefectiveKey', () => {
  test('gives ktiv male and ktiv haser one key', () => {
    expect(toDefectiveKey('שולחן')).toBe('שלחן');
    expect(toDefectiveKey('שֻׁלְחָן')).toBe('שלחן');
    expect(toDefectiveKey('עיניים')).toBe(toDefectiveKey('עֵינַיִם'));
  });

  test('keeps ו and י at the start and end of each word', () => {
    expect(toDefectiveKey('ויקרא ילדי')).toBe('וקרא ילדי');
  });

  test('counts a word after a maqaf as a word of its own', () => {
    expect(toDefectiveKey('בית־ויטמין')).toBe('בת וטמן');
  });
});

describe('spellsWord', () => {
  test('matches a pointed word to its ktiv male spelling', () => {
    expect(spellsWord('שֻׁלְחָן', 'שולחן')).toBe(true);
  });

  test('refuses a pointed field that holds more than the word', () => {
    expect(spellsWord('(ms) בַּיִת (mp) בָּתִּים', 'בית')).toBe(false);
  });

  test('refuses another word', () => {
    expect(spellsWord('כֶּלֶב', 'חתול')).toBe(false);
  });
});
