import { describe, expect, test } from 'vitest';
import type { MeaningLine, OfferedLine } from '../meanings/line.ts';
import { withLineSeparated } from '../meanings/separate-and-combine.ts';
import { offered, swap } from '../testing/meaning-lines.ts';
import { meaningsAnswered, meaningsImprovement } from './meanings-improvement.ts';
import { meaningsRequest } from './meanings-request.ts';

describe('meaningsImprovement', () => {
  const possible = { kind: 'possible' };
  const verb = { word: 'לדבר', wordPointed: 'לְדַבֵּר', partOfSpeech: 'verb' } as const;
  const noun = { word: 'כנף', wordPointed: 'כָּנָף', partOfSpeech: 'noun' } as const;
  type Word = { word: string; wordPointed: string; partOfSpeech: 'verb' | 'noun' };

  function blocked(reason: string) {
    return { kind: 'blocked', reason };
  }

  /** What is left to improve in `now`, once Claude answered about `word` with `lines`. */
  function leftAfter(word: Word, lines: MeaningLine[], now: MeaningLine[], nowWord: Word = word) {
    const asked = meaningsRequest({ ...word, meanings: lines }, undefined);
    const answered = meaningsAnswered(asked, lines, lines);
    return meaningsImprovement({ ...nowWord, meanings: now, answered }).kind;
  }

  describe('before Claude answers', () => {
    test.each<[string, Word, MeaningLine[]]>([
      ['a noun’s typed meaning, as a word opened from Anki has', noun, [{ english: 'wing' }]],
      ['a verb’s, with its preposition', verb, [{ english: 'to talk', preposition: 'עם' }]],
      ['a definition not on the card', noun, [offered('wing')]],
      ['a line from Claude’s answer in another window', noun, [offered('wing', { claude: {} })]],
    ])('is possible for %s', (_, word, meanings) => {
      expect(meaningsImprovement({ ...word, meanings, answered: undefined })).toEqual(possible);
    });

    test('asks for the word, then the part of speech, then a meaning', () => {
      const nothing = { wordPointed: '', meanings: [{ english: '' }], answered: undefined };
      expect(meaningsImprovement({ ...nothing, word: ' ', partOfSpeech: undefined })).toEqual(
        blocked('Type the word first.'),
      );
      expect(meaningsImprovement({ ...nothing, word: 'כנף', partOfSpeech: undefined })).toEqual(
        blocked('Choose the part of speech first.'),
      );
      expect(meaningsImprovement({ ...nothing, word: 'כנף', partOfSpeech: 'noun' })).toEqual(
        blocked('Type a meaning first.'),
      );
    });
  });

  describe('once Claude answered', () => {
    const typed: MeaningLine = {
      english: 'wing thing',
      claude: {},
      rewording: { claudes: 'wing' },
    };
    const extra = offered('a wing of a building', {
      english: 'wing (of a building)',
      claude: { english: 'wing (of a building)' },
      definitionWording: { source: 'wiktionary', english: 'a wing of a building' },
    });

    test.each<[string, MeaningLine[]]>([
      ['nothing', [typed, extra]],
      ['the order', [extra, typed]],
      ['which are on the card', [typed, { ...extra, onCard: 'chosen' }]],
      ['which wording a typed meaning uses', [{ ...typed, english: 'wing' }, extra]],
      ['which wording a definition uses', [typed, { ...swap(extra), onCard: 'chosen' }]],
      ['a meaning removed', [extra]],
      ['a blank row', [typed, extra, { english: '' }]],
      ['an edit to a meaning off the card', [typed, { ...extra, english: 'annex' }]],
    ])('is done when the learner changes only: %s', (_, now) => {
      expect(leftAfter(noun, [typed, extra], now)).toBe('done');
    });

    test.each<[string, MeaningLine[]]>([
      ['a meaning is reworded', [{ ...typed, english: 'bird wing' }, extra]],
      ['a meaning is added', [typed, extra, { english: 'flank' }]],
      ['an entry’s definition joins the list', [typed, extra, offered('side')]],
    ])('is possible again once %s', (_, now) => {
      expect(leftAfter(noun, [typed, extra], now)).toBe('possible');
    });

    test('is possible again once the word, its niqqud or its part of speech changes', () => {
      expect(leftAfter(noun, [typed], [typed], verb)).toBe('possible');
      expect(leftAfter(noun, [typed], [typed], { ...noun, wordPointed: 'כְּנָף' })).toBe('possible');
    });

    test('counts what it was asked about as seen, even where Claude said nothing of it', () => {
      const asked = meaningsRequest({ ...noun, meanings: [{ english: 'wing' }] }, undefined);
      const meanings = [{ english: 'wing' }];
      const answered = meaningsAnswered(asked, meanings, meanings);
      expect(meaningsImprovement({ ...noun, meanings, answered }).kind).toBe('done');
    });

    test('is possible again once a meaning is reworded while Claude answers again', () => {
      const asked = meaningsRequest({ ...noun, meanings: [typed, extra] }, undefined);
      const meanings = [{ ...typed, english: 'bird wing' }, extra];
      const answered = meaningsAnswered(asked, meanings, meanings);
      expect(meaningsImprovement({ ...noun, meanings, answered }).kind).toBe('possible');
    });

    test('is done whether definitions are combined or separated', () => {
      const parts = [offered('wing', { claude: {} }), offered('flank', { claude: {} })];
      const combined = offered('wing', {
        english: 'wing, flank',
        onCard: 'chosen',
        definitions: ['wing', 'flank'],
        claude: { english: 'wing, flank' },
        parts,
      });
      const separated = withLineSeparated([combined], combined);
      expect(leftAfter(noun, [combined], separated)).toBe('done');
      expect(leftAfter(noun, separated, [combined])).toBe('done');
    });

    describe('about a verb', () => {
      const talk: MeaningLine = {
        english: 'to talk',
        preposition: 'את',
        claude: { note: { preposition: 'את', instead: 'עם' } },
      };

      test('is done once the learner takes the preposition Claude would choose', () => {
        expect(leftAfter(verb, [talk], [{ ...talk, preposition: 'עם' }])).toBe('done');
      });

      test('is possible again with any other preposition', () => {
        expect(leftAfter(verb, [talk], [{ ...talk, preposition: 'על' }])).toBe('possible');
      });

      test('misses a preposition only for a meaning on the card', () => {
        const unsure = offered('to mean', { claude: {} });
        expect(leftAfter(verb, [unsure], [unsure])).toBe('done');
        const chosen: OfferedLine = { ...unsure, onCard: 'chosen' };
        expect(leftAfter(verb, [chosen], [chosen])).toBe('prepositionMissing');
        expect(leftAfter(verb, [chosen], [chosen, { english: 'to say' }])).toBe('possible');
      });
    });
  });
});

describe('meaningsAnswered', () => {
  const typed: MeaningLine = { english: 'to say', preposition: 'את' };
  const reworded: MeaningLine = { ...typed, claude: {}, rewording: { claudes: 'to tell' } };
  const note = { preposition: 'את', instead: 'ל' } as const;

  function outcome(
    before: MeaningLine[],
    after: MeaningLine[],
    partOfSpeech: 'verb' | 'noun' = 'verb',
  ) {
    const word = { word: 'לומר', wordPointed: 'לוֹמַר', partOfSpeech };
    const asked = meaningsRequest({ ...word, meanings: before }, undefined);
    return meaningsAnswered(asked, before, after).outcome;
  }

  test.each<[string, MeaningLine[], MeaningLine[]]>([
    ['a preposition', [{ english: 'to say' }], [typed]],
    ['a meaning', [typed], [typed, offered('to mean', { onCard: 'chosen' })]],
    [
      'a definition’s wording',
      [offered('to say, tell', { onCard: 'chosen' })],
      [offered('to say, tell', { onCard: 'chosen', english: 'to say' })],
    ],
  ])('improved the card with %s', (_, before, after) => {
    expect(outcome(before, after)).toBe('improved');
  });

  test.each<[string, MeaningLine[], MeaningLine[]]>([
    ['a wording', [typed], [reworded]],
    ['a wording from an earlier answer', [reworded], [reworded]],
    ['a note', [typed], [{ ...typed, claude: { note } }]],
    ['a meaning off the card', [typed], [typed, offered('to mean')]],
  ])('only suggested %s', (_, before, after) => {
    expect(outcome(before, after)).toBe('suggested');
  });

  test.each<[string, MeaningLine[], MeaningLine[]]>([
    ['Claude only answered', [typed], [{ ...typed, claude: {} }]],
    [
      'the card already has Claude’s wording',
      [reworded, { ...typed, english: 'to tell' }],
      [reworded, { ...typed, english: 'to tell' }],
    ],
  ])('changed nothing where %s', (_, before, after) => {
    expect(outcome(before, after)).toBe('unchanged');
  });

  test('ignores a note from when the word was a verb', () => {
    const line = { ...typed, claude: { note } };
    expect(outcome([line], [line], 'noun')).toBe('unchanged');
  });
});
