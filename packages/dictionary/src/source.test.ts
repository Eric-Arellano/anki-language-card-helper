import { describe, expect, test } from 'vitest';
import { readEntry } from './source.ts';
import { fixtureLines, readFixtureLine } from './testing/fixture-entries.ts';

function fixtureLine(word: string, pos: string) {
  const line = fixtureLines(word).find((other) => other.pos === pos);
  if (line === undefined) throw new Error(`The fixture has no ${pos} ${word}`);
  return line;
}

function entry(word: string, pos: string) {
  return readFixtureLine(fixtureLine(word, pos));
}

describe('readEntry', () => {
  test('takes each gloss from its raw form, and none from an alt-of sense', () => {
    expect(entry('אדרבא', 'adv').facts).toMatchObject({
      glosses: ['(Ashkenazi) by all means, definitely'],
      altOf: ['אַדְּרַבָּה'],
    });
  });

  describe('for a canonical form wrapped in a direction control', () => {
    test('drops the control from its pointed spelling and its keys', () => {
      const { pointed, keyForms } = entry('הרשאה', 'noun');
      expect(pointed).toBe('הַרְשָׁאָה');
      expect(keyForms).toEqual(['הרשאה', 'הַרְשָׁאָה']);
    });
  });

  describe('for a noun with possessed forms', () => {
    test('keys its plurals, construct and definite forms, but no possessed form', () => {
      expect(entry('כלב', 'noun').keyForms).toEqual([
        'כלב',
        'כֶּלֶב',
        'כְּלָבִים',
        'כֶּלֶב־',
        'כַּלְבֵי־',
        'כַּלְבָּה',
        'כֶּלֶב',
        'הַכֶּלֶב',
        'כֶּלֶב־',
        'כְּלָבִים',
        'הַכְּלָבִים',
        'כַּלְבֵי־',
        'כַּלְבָּה',
        'הַכַּלְבָּה',
        'כַּלְבַּת־',
        'כְּלָבוֹת',
        'הַכְּלָבוֹת',
        'כַּלְבוֹת־',
      ]);
    });
  });

  describe('for a canonical form without niqqud', () => {
    test('gives no pointed spelling', () => {
      expect(entry('שמים', 'noun').pointed).toBeUndefined();
    });
  });

  describe('for a canonical form wiktextract split', () => {
    test.each([
      ['at a maqaf', 'כדור רגל', 'noun', 'כַּדּוּר־רֶגֶל'],
      ['after a prefix', 'בדרך כלל', 'adv', 'בְּדֶרֶךְ־כְּלָל'],
    ])('takes the head template’s spelling %s', (_, word, pos, pointed) => {
      expect(entry(word, pos).pointed).toBe(pointed);
    });
  });

  describe('for a canonical form followed by something that isn’t Hebrew', () => {
    test('takes the head template’s spelling', () => {
      expect(entry('רקד', 'verb').pointed).toBe('רָקַד');
    });
  });

  describe('for a head that gives the title and then its pointing', () => {
    test('takes the pointing alone', () => {
      expect(entry('בינתיים', 'adv').pointed).toBe('בֵּינְתַיִם');
    });
  });

  describe('for a plural wiktextract split inside a word', () => {
    test('takes the head template’s spelling', () => {
      expect(entry('כאב ראש', 'noun').facts.plurals).toEqual(['כְּאֵבֵי רֹאשׁ']);
    });
  });

  describe('for an infinitive filed as a verb of its own', () => {
    test('is no lemma', () => {
      expect(entry('לדעת', 'verb').isLemma).toBe(false);
    });
  });

  describe('for a verb form that only its head template marks as one', () => {
    test('is no lemma', () => {
      const { isLemma, facts } = entry('פורץ', 'verb');
      expect(facts.formOf).toEqual([]);
      expect(isLemma).toBe(false);
    });
  });

  describe('for a verb whose past starts with ל, as an infinitive does', () => {
    test('takes only the infinitive as one', () => {
      expect(entry('למד', 'verb').facts.infinitives).toEqual([
        { pointed: 'לִלְמֹד', unpointed: 'ללמוד' },
      ]);
    });
  });

  describe('for an infinitive whose link leaves out a י that ktiv male writes', () => {
    test('gives it no unpointed spelling', () => {
      expect(entry('נשאר', 'verb').facts.infinitives).toEqual([{ pointed: 'לְהִשָּׁאֵר' }]);
    });
  });

  describe('for a blend', () => {
    test('takes both roots', () => {
      expect(entry('רמקול', 'noun').facts.roots).toEqual(['ק־ו־ל', 'ר־ו־ם']);
    });
  });

  describe('for a conjugation stem that is not the root', () => {
    test('keeps the rootbox apart from it', () => {
      const { facts, conjugationRoots } = entry('הוציא', 'verb');
      expect(facts.roots).toEqual(['י־צ־א']);
      expect(conjugationRoots).toEqual(['ו־צ־א']);
    });
  });

  describe('for a conjugation stem split across arguments', () => {
    test('takes no root from it', () => {
      expect(entry('טלגרף', 'verb').conjugationRoots).toEqual([]);
    });
  });

  describe('for a root category with a sense label', () => {
    test('drops the label and the shin dot', () => {
      expect(entry('חירשות', 'noun').categoryRoots).toEqual(['ח־ר־ש']);
    });
  });

  describe('for an infinitive the table spells two ways unpointed', () => {
    test('gives it no unpointed spelling', () => {
      expect(entry('נשר', 'verb').facts.infinitives).toEqual([{ pointed: 'לִנְשֹׁר' }]);
    });
  });

  describe('for a head template naming infinitives without ל', () => {
    test('takes the table’s infinitive instead', () => {
      expect(entry('גווע', 'verb').facts.infinitives).toEqual([
        { pointed: 'לִגְוֺעַ', unpointed: 'לגווע' },
      ]);
    });
  });

  describe('for an adjective with two masculine plurals', () => {
    test('takes both, and only its one feminine and feminine plural', () => {
      expect(entry('ישראלי', 'adj').facts).toMatchObject({
        feminines: ['יִשְׂרְאֵלִית'],
        masculinePlurals: ['יִשְׂרְאֵלִים', 'יִשְׂרְאֵלִיִּים'],
        femininePlurals: ['יִשְׂרְאֵלִיּוֹת'],
      });
    });
  });

  describe('for a line it can’t read', () => {
    test.each([
      ['one that isn’t JSON', undefined],
      ['one in another language', { ...fixtureLine('כלב', 'noun'), lang_code: 'yi' }],
      ['one without a word', { pos: 'noun', lang_code: 'he' }],
    ])('gives nothing for %s', (_, json) => {
      expect(readEntry(json)).toBeUndefined();
    });
  });
});
