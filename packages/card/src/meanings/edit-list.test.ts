import { describe, expect, test } from 'vitest';
import { offered, swap, TO_MEAN, TO_SAY, toSay } from '../testing/meaning-lines.ts';
import {
  holdsMeaning,
  withDefinitionsAppended,
  withDefinitionsOffered,
  withLineAdded,
  withLineMoved,
  withLineOffCard,
  withLineRestored,
  withoutRepeatedOffers,
} from './edit-list.ts';
import type { MeaningLine, OfferedLine } from './line.ts';

// Wiktionary's definitions, as the dictionary gives them for חִכָּה and דַּבֵּר.
const TO_WAIT = 'to wait, wait for [with לְ־ ‘for’]';
const SPEAK_IMPERATIVE = 'Masculine singular imperative of דיבר / דִּבֵּר (dibér)';

const STARTED = { onCard: 'started' } as const;

describe('withDefinitionsOffered', () => {
  test('starts all but the rare senses on the card, in place of a blank row', () => {
    const wife = '(archaic) to take as a wife';
    expect(withDefinitionsOffered([{ english: '' }], [TO_SAY, wife, TO_MEAN])).toEqual([
      offered(TO_SAY, STARTED),
      offered(wife),
      offered(TO_MEAN, STARTED),
    ]);
  });

  test('keeps the blank row where there is no definition', () => {
    expect(withDefinitionsOffered([{ english: '' }], [])).toEqual([{ english: '' }]);
  });

  test('adds each definition no line holds, once, off the card beside a typed meaning', () => {
    expect(withDefinitionsOffered([{ english: TO_SAY }], [TO_SAY, TO_MEAN, TO_MEAN])).toEqual([
      { english: TO_SAY },
      offered(TO_MEAN),
    ]);
  });

  test('adds no definition that Claude reworded a line for', () => {
    expect(withDefinitionsOffered([{ english: 'to talk' }, toSay], [TO_SAY])).toEqual([
      { english: 'to talk' },
      toSay,
    ]);
  });

  test('keeps a preposition chosen before the pick only for an only definition', () => {
    const blank = { english: '', preposition: 'ל' as const };
    expect(withDefinitionsOffered([blank], [TO_WAIT])).toEqual([
      offered(TO_WAIT, { ...STARTED, preposition: 'ל' }),
    ]);
    expect(withDefinitionsOffered([blank], [TO_SAY, TO_MEAN])).toEqual([
      offered(TO_SAY, STARTED),
      offered(TO_MEAN, STARTED),
    ]);
  });
});

describe('withDefinitionsAppended', () => {
  test('leaves a blank row, and starts nothing on the card', () => {
    expect(withDefinitionsAppended([{ english: '' }], [TO_SAY])).toEqual([
      { english: '' },
      offered(TO_SAY),
    ]);
  });
});

describe('withoutRepeatedOffers', () => {
  const typed: MeaningLine = {
    english: 'to say',
    preposition: 'את',
    rewording: { claudes: 'to say (something)' },
  };

  test.each<[string, Partial<OfferedLine>]>([
    ['the learner’s wording', { english: 'to say', preposition: 'את' }],
    ['Claude’s wording for it', { english: 'to say (something)', preposition: 'את' }],
  ])('leaves out a line off the card in %s', (_, line) => {
    expect(withoutRepeatedOffers([typed, { ...toSay, ...line }])).toEqual([typed]);
  });

  test.each<[string, Partial<OfferedLine>]>([
    ['another meaning', { english: 'to mean', preposition: 'את' }],
    ['another preposition', { english: 'to say', preposition: 'ל' }],
    ['a place on the card', { english: 'to say', preposition: 'את', onCard: 'chosen' }],
  ])('keeps a line with %s', (_, line) => {
    const lines = [typed, { ...toSay, ...line }];
    expect(withoutRepeatedOffers(lines)).toEqual(lines);
  });
});

describe('withLineAdded', () => {
  const line = offered(TO_WAIT, { preposition: 'ל' });
  const added = { ...line, onCard: 'chosen' };
  const typed = { english: 'to tell' };
  const blank = { english: '' };

  test('puts the line after the others on the card, before a row still to type in', () => {
    const lines = [line, typed, offered(TO_SAY), blank];
    expect(withLineAdded(lines, line)).toEqual([typed, added, offered(TO_SAY), blank]);
  });

  test('takes the place of a blank row with nothing else on the card', () => {
    expect(withLineAdded([offered(TO_SAY), line, blank], line)).toEqual([added, offered(TO_SAY)]);
  });
});

describe('withLineOffCard', () => {
  test('removes a line the learner typed', () => {
    const typed = { english: 'to tell' };
    expect(withLineOffCard([typed, { english: TO_MEAN }], typed)).toEqual([{ english: TO_MEAN }]);
  });

  test('offers a definition again, keeping its edits, and that the learner took it off', () => {
    const edits = { english: 'to say', preposition: 'ל' } as const;
    const edited = offered(TO_SAY, { ...edits, ...STARTED });
    const [removed] = withLineOffCard([edited], edited) as [OfferedLine];
    expect(removed).toStrictEqual(offered(TO_SAY, edits));
    expect(withLineAdded([removed], removed)).toStrictEqual([
      offered(TO_SAY, { ...edits, onCard: 'chosen' }),
    ]);
  });

  test("gives an emptied definition Wiktionary's wording back", () => {
    const emptied = offered(TO_SAY, { english: ' ', onCard: 'chosen' });
    expect(withLineOffCard([{ english: 'to tell' }, emptied], emptied)).toEqual([
      { english: 'to tell' },
      offered(TO_SAY),
    ]);
  });

  test("gives a line emptied since a swap Wiktionary's wording back, not Claude's", () => {
    const emptied = { ...swap({ ...toSay, onCard: 'chosen' }), english: '' };
    expect(withLineOffCard([emptied], emptied)[0]).toEqual(swap(toSay));
  });

  test('leaves a blank row in place of the last line on the card', () => {
    const typed = { english: 'to tell' };
    expect(withLineOffCard([typed], typed)).toEqual([{ english: '' }]);
    expect(withLineOffCard([typed, offered(TO_MEAN)], typed)).toEqual([
      offered(TO_MEAN),
      { english: '' },
    ]);
  });
});

describe('withLineMoved', () => {
  const first = { english: 'to tell' };
  const between = offered(TO_SAY);
  const last = offered(TO_MEAN, { onCard: 'chosen' });

  test('trades places with the next line on the card, past one off it', () => {
    expect(withLineMoved([first, between, last], last, -1)).toEqual([last, between, first]);
  });

  test('makes the order of both the learner’s choice', () => {
    const lines = [offered(TO_SAY, STARTED), offered(TO_MEAN, STARTED)] as const;
    expect(withLineMoved(lines, lines[1], -1)).toStrictEqual([
      offered(TO_MEAN, { onCard: 'chosen' }),
      offered(TO_SAY, { onCard: 'chosen' }),
    ]);
  });

  test('changes nothing at the end of the card', () => {
    expect(withLineMoved([first, last, between], last, 1)).toEqual([first, last, between]);
  });
});

describe('withLineRestored', () => {
  const held = offered(TO_SAY, { english: 'to say', onCard: 'chosen' });

  test('adds its definition again, as Anki holds it, where it is still offered', () => {
    expect(withLineRestored([{ english: 'to tell' }, offered(TO_SAY)], held, 0)).toEqual([
      held,
      { english: 'to tell' },
    ]);
  });

  test('adds a typed line once its entry is no longer picked', () => {
    expect(withLineRestored([{ english: 'to tell' }], held, 1)).toStrictEqual([
      { english: 'to tell' },
      { english: 'to say' },
    ]);
  });

  test('leaves its definition alone where that is on the card already', () => {
    const reworded = offered(TO_SAY, { english: 'to tell', onCard: 'chosen' });
    expect(withLineRestored([reworded], held, 1)).toEqual([reworded, { english: 'to say' }]);
  });

  test('counts its place among the lines on the card', () => {
    const lines = [offered(TO_MEAN), { english: 'to tell' }, { english: 'to order' }];
    expect(withLineRestored(lines, { english: 'to say' }, 1)).toEqual([
      offered(TO_MEAN),
      { english: 'to tell' },
      { english: 'to say' },
      { english: 'to order' },
    ]);
  });
});

describe('holdsMeaning', () => {
  test('ignores the spaces around a row or a meaning', () => {
    expect(holdsMeaning([{ english: `  ${TO_SAY} ` }], TO_SAY)).toBe(true);
    expect(holdsMeaning([{ english: TO_SAY }], ` ${TO_SAY}  `)).toBe(true);
  });

  test('compares the Hebrew in a meaning after NFC', () => {
    // דִּבֵּר with each dagesh before its vowel, the order NFC reverses.
    const typed = 'Masculine singular imperative of דיבר / ד\u05BC\u05B4ב\u05BC\u05B5ר (dibér)';
    expect(holdsMeaning([{ english: typed }], SPEAK_IMPERATIVE)).toBe(true);
  });

  test('tells an edited row from the meaning', () => {
    expect(holdsMeaning([{ english: 'to say' }], TO_SAY)).toBe(false);
  });
});
