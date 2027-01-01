import { describe, expect, test } from 'vitest';
import { offered, swap, TO_MEAN, TO_SAY, toSay } from '../testing/meaning-lines.ts';
import {
  combinedDefinitions,
  newFromClaude,
  rewordingSwapped,
  swappableDefinitionWording,
  swappableRewording,
  withDefinitionWordingSwapped,
} from './claudes-wording.ts';
import type { MeaningLine, OfferedLine } from './line.ts';

const combined = offered(TO_SAY, {
  english: 'to say, mean',
  definitions: [TO_SAY, TO_MEAN],
  claude: { english: 'to say, mean' },
});

// As Claude made the second line of “to say, tell”, after `toSay`.
const toTell: OfferedLine = {
  ...toSay,
  key: 'to tell (someone) ל',
  english: 'to tell (someone)',
  claude: { english: 'to tell (someone)' },
};

describe('withDefinitionWordingSwapped', () => {
  test('swaps the English alone, leaving the preposition, its place on the card and the other lines', () => {
    const line: OfferedLine = { ...toSay, preposition: 'את', onCard: 'chosen' };
    expect(withDefinitionWordingSwapped([line, toTell], line)).toEqual([
      { ...line, english: TO_SAY, definitionWording: { source: 'claude', english: 'to say' } },
      toTell,
    ]);
  });

  test('keeps the edits to each wording', () => {
    const line: OfferedLine = {
      ...toSay,
      english: 'to say aloud',
      definitionWording: { source: 'wiktionary', english: 'to say, tell, utter' },
    };
    const swapped = swap(line);
    expect(swapped.english).toBe('to say, tell, utter');
    expect(swap(swapped)).toEqual(line);
  });

  test('drops Claude’s rewording of the wording that goes', () => {
    expect(swap({ ...toSay, rewording: { claudes: 'to state' } }).rewording).toBeUndefined();
  });

  test('gives an emptied wording back as it was offered', () => {
    const swapped = swap({ ...toSay, english: ' ' });
    expect(swapped.definitionWording).toEqual({ source: 'claude', english: 'to say' });
    expect(swap({ ...swapped, english: '' })).toEqual(toSay);
  });

  test('changes nothing without another wording', () => {
    expect(swap(offered(TO_SAY))).toEqual(offered(TO_SAY));
  });
});

describe('swappableDefinitionWording', () => {
  const wiktionarys = { source: 'wiktionary', english: TO_SAY, isEdited: false };

  test('is offered under the first line Claude made of a definition', () => {
    expect(swappableDefinitionWording([toSay, toTell], toSay)).toEqual(wiktionarys);
    expect(swappableDefinitionWording([toSay, toTell], toTell)).toBeUndefined();
    expect(swappableDefinitionWording([toTell, toSay], toTell)).toEqual(wiktionarys);
  });

  test('stays under the line that has Wiktionary’s wording, wherever it moves', () => {
    const swapped = swap(toSay);
    expect(swappableDefinitionWording([toTell, swapped], toTell)).toBeUndefined();
    expect(swappableDefinitionWording([toTell, swapped], swapped)).toEqual({
      source: 'claude',
      english: 'to say',
      isEdited: false,
    });
  });

  test('isn’t offered beside a line whose Wiktionary wording Claude kept', () => {
    const kept = offered(TO_SAY, { claude: { english: TO_SAY } });
    expect(swappableDefinitionWording([toTell, kept], toTell)).toBeUndefined();
    expect(swappableDefinitionWording([toTell, kept], kept)).toBeUndefined();
  });

  test('is offered though the learner’s own wording of the definition comes first', () => {
    const edited = offered(TO_SAY, { english: 'to say aloud', onCard: 'chosen', claude: {} });
    expect(swappableDefinitionWording([edited, toTell], toTell)).toEqual(wiktionarys);
  });

  test('is offered below lines that Claude made of other definitions', () => {
    const toMean = offered(TO_MEAN, { english: 'to signify', claude: { english: 'to signify' } });
    expect(swappableDefinitionWording([toMean, combined, toSay], toSay)).toEqual(wiktionarys);
  });

  test('says when the learner edited it', () => {
    const line = swap({ ...toSay, english: 'to say aloud' });
    expect(swappableDefinitionWording([line], line)).toEqual({
      source: 'claude',
      english: 'to say aloud',
      isEdited: true,
    });
  });
});

describe('combinedDefinitions', () => {
  test('is every definition Claude combined, under the first line it made of them', () => {
    const second = { ...combined, key: 'to mean ל' };
    expect(combinedDefinitions([combined, second], combined)).toEqual([TO_SAY, TO_MEAN]);
    expect(combinedDefinitions([combined, second], second)).toEqual([]);
    expect(combinedDefinitions([toSay, combined], combined)).toEqual([TO_SAY, TO_MEAN]);
  });

  test.each<[string, MeaningLine]>([
    ['of one definition', toSay],
    ['the learner typed', { english: 'to say' }],
  ])('is nothing for a line %s', (_, line) => {
    expect(combinedDefinitions([line], line)).toEqual([]);
  });
});

describe('newFromClaude', () => {
  test('is a meaning Claude added, from no definition', () => {
    const toOrder = offered(TO_SAY, { definitions: [], claude: { english: TO_SAY } });
    expect(newFromClaude([toOrder], toOrder)).toEqual({ from: [] });
  });

  test('is a line Claude split from a meaning the learner typed', () => {
    const split = offered('to tell', {
      definitions: [],
      claude: { english: 'to tell', splitFrom: TO_SAY },
    });
    expect(newFromClaude([split], split)).toEqual({ from: [TO_SAY] });
  });

  test('is each line Claude split from a definition, but the one that offers its wording', () => {
    expect(newFromClaude([toSay, toTell], toTell)).toEqual({ from: [TO_SAY] });
    expect(newFromClaude([toSay, toTell], toSay)).toBeUndefined();
  });

  test.each<[string, MeaningLine]>([
    ['the learner typed', { english: 'to say', claude: {} }],
    ['Claude hasn’t reworded', offered(TO_SAY, { claude: {} })],
  ])('is nothing for a line %s', (_, line) => {
    expect(newFromClaude([line], line)).toBeUndefined();
  });
});

describe('a rewording', () => {
  const typed: MeaningLine = { english: 'to say things', rewording: { claudes: 'to say' } };
  const reworded = { ...typed, ...rewordingSwapped(typed) };

  test('swaps with the learner’s wording and back', () => {
    expect(swappableRewording([typed], typed)).toEqual({ source: 'claude', english: 'to say' });
    expect(reworded.english).toBe('to say');
    expect(swappableRewording([reworded], reworded)).toEqual({
      source: 'learner',
      english: 'to say things',
    });
    expect({ ...reworded, ...rewordingSwapped(reworded) }).toEqual(typed);
  });

  test('keeps the learner’s edits to Claude’s wording, but not an emptied one', () => {
    expect(rewordingSwapped({ ...reworded, english: 'to say it' }).rewording).toEqual({
      claudes: 'to say it',
    });
    expect(rewordingSwapped({ ...reworded, english: ' ' }).rewording).toEqual({
      claudes: 'to say',
    });
  });

  test.each<[string, MeaningLine]>([
    ['the line says it already', { ...typed, english: 'to say' }],
    ['the learner’s was blank', { ...typed, rewording: { claudes: 'to say', learners: '' } }],
    ['Claude gave none', { english: 'to say' }],
  ])('isn’t offered where %s', (_, line) => {
    expect(swappableRewording([line], line)).toBeUndefined();
  });

  test('of Claude’s isn’t offered while another line puts it on the card', () => {
    const claudes = { source: 'claude', english: 'to say' };
    expect(swappableRewording([typed, { ...toSay, onCard: 'chosen' }], typed)).toBeUndefined();
    expect(swappableRewording([typed, toSay], typed)).toEqual(claudes);
    const withAnotherPreposition: MeaningLine = { english: 'to say', preposition: 'ל' };
    expect(swappableRewording([typed, withAnotherPreposition], typed)).toEqual(claudes);
  });
});
