import { describe, expect, test } from 'vitest';
import {
  hasConsonantalYodOrVav,
  hasNiqqud,
  hasUnwrittenVav,
  hasUnwrittenYod,
  includesPointedText,
  isSamePointedText,
  isSameReading,
  spellsWord,
  toComparisonKey,
  toDefectiveKey,
  toLookupKey,
  uniquePointedText,
  withoutDirectionControls,
} from './normalize.ts';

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

describe('withoutDirectionControls', () => {
  test.each([
    ['an embedding', '\u202Bסקיני ג׳ינס\u202C', 'סקיני ג׳ינס'],
    ['an override', '\u202Eיָשְׁפֵה\u202C', 'יָשְׁפֵה'],
    ['an isolate', '\u2067זָוִית חַדָּה\u2069', 'זָוִית חַדָּה'],
    ['a mark', '\u200Fכֶּלֶב\u200E\u061C', 'כֶּלֶב'],
  ])('strips %s and keeps the points', (_, text, stripped) => {
    expect(withoutDirectionControls(text)).toBe(stripped);
  });
});

describe('hasNiqqud', () => {
  test.each([
    ['כֶּלֶב', true],
    ['כלב', false],
    ['ד־ב־ר', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasNiqqud(text)).toBe(expected);
  });
});

describe('hasConsonantalYodOrVav', () => {
  test.each([
    ['לְטַיֵּל', true],
    ['לְהִתְכַּוֵּן', true],
    ['לְהַרְוִיחַ', true],
    ['לְיַשֵּׁם', true],
    ['לְדַבֵּר', false],
    ['לָקוּם', false],
    ['לִהְיוֹת', false],
    ['יֶלֶד', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasConsonantalYodOrVav(text)).toBe(expected);
  });

  test('answers the same whatever the order of combining marks', () => {
    // The dagesh before the tsere.
    expect(hasConsonantalYodOrVav('לְטַי\u05BC\u05B5ל')).toBe(true);
  });
});

describe('hasUnwrittenYod', () => {
  test.each([
    ['לְהִשָּׁאֵר', true],
    ['לְהִכָּנֵס', true],
    ['לְהִשָּׂרֵף', true],
    ['לְהֵעָלֵם', true],
    ['לְהֵרָדֵם', true],
    ['לְהִתְלַבֵּשׁ', false],
    ['לִשְׁמֹר', false],
    ['לְהַגִּיד', false],
    ['לְדַבֵּר', false],
    ['לְהָבִין', false],
    ['טִיֵּל', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasUnwrittenYod(text)).toBe(expected);
  });

  test('answers the same whatever the order of combining marks', () => {
    // The shin dot before the qamats and dagesh.
    expect(hasUnwrittenYod('לְהִש\u05C1\u05B8\u05BCאֵר')).toBe(true);
  });
});

describe('hasUnwrittenVav', () => {
  test.each([
    ['מְדֻבָּר', true],
    ['מְבֹרָךְ', true],
    ['מְדַבֵּר', false],
    ['אוֹכֵל', false],
    ['הוֹוֶה', false],
  ])('answers %s with %s', (text, expected) => {
    expect(hasUnwrittenVav(text)).toBe(expected);
  });

  test('answers the same whatever the order of combining marks', () => {
    // בֹּשׁ, with the dagesh before the holam.
    expect(hasUnwrittenVav('ב\u05BC\u05B9ש\u05C1')).toBe(true);
  });
});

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
