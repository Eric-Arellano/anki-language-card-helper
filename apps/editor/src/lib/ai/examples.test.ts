import type { ExamplesRequest } from '@anki-hebrew/card/ai/requests.ts';
import { claudeMessage, fakeClaude, textBlock } from '@anki-hebrew/claude/testing/fake-claude.ts';
import { PARTS_OF_SPEECH } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, guidanceText } from '#lib/field-help.ts';
import { examplesPrompt, toExamples, writeExamples } from './examples.ts';

const sefer: ExamplesRequest = {
  word: 'ספר',
  wordPointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }, { english: '(archaic) a writing' }],
  forms: [],
  examples: [],
};

const lishmor: ExamplesRequest = {
  word: 'לשמור',
  wordPointed: 'לִשְׁמֹר',
  partOfSpeech: 'verb',
  meanings: [
    { english: 'to keep', preposition: 'את' },
    { english: 'to guard, look after', preposition: 'על' },
  ],
  forms: [],
  examples: [],
};

describe('examplesPrompt', () => {
  test('gives the word with its meanings, and leaves out blank niqqud', () => {
    expect(examplesPrompt({ ...sefer, wordPointed: ' ' }).user).toBe(
      ['Word: ספר', 'Part of speech: noun', 'Meanings:', '- book', '- (archaic) a writing'].join(
        '\n',
      ),
    );
  });

  test('gives the help for the part of speech', () => {
    const { system } = examplesPrompt(lishmor);
    expect(system).toContain(guidanceText(FIELD_HELP.examples.verb));
  });

  describe('for a verb', () => {
    test('numbers its meanings, each with its preposition', () => {
      expect(examplesPrompt(lishmor).user).toBe(
        [
          'Word: לשמור',
          'With niqqud: לִשְׁמֹר',
          'Part of speech: verb',
          'Meanings, each with its preposition:',
          '1. to keep [את]',
          '2. to guard, look after [על]',
        ].join('\n'),
      );
    });
  });

  test('gives another part of speech’s meanings without a preposition', () => {
    const meanings = [{ english: 'book', preposition: 'את' as const }];
    expect(examplesPrompt({ ...sefer, meanings }).user).toMatch(/\nMeanings:\n- book$/);
  });

  describe('with examples on the card', () => {
    test('lists them last, and says to add to them', () => {
      const examples = [{ hebrew: 'ספר חדש.', english: 'A new book.' }];
      const { system, user } = examplesPrompt({ ...sefer, examples });
      expect(user).toMatch(/\nExamples already on the card:\n- ספר חדש\. \| A new book\.$/);
      expect(system).toContain('The card already has examples');
      expect(examplesPrompt(sefer).system).not.toContain('The card already has examples');
    });
  });

  describe('with forms', () => {
    test('lists each after the meanings, with its label where it has one', () => {
      const { user } = examplesPrompt({
        ...sefer,
        wordPointed: '',
        partOfSpeech: 'other',
        forms: [
          { label: 'f', form: 'שְׁתַּיִם' },
          { label: '', form: 'שְׁנֵי' },
        ],
      });
      expect(user).toBe(
        [
          'Word: ספר',
          'Part of speech: other',
          'Meanings:',
          '- book',
          '- (archaic) a writing',
          'Forms:',
          '- f: שְׁתַּיִם',
          '- שְׁנֵי',
        ].join('\n'),
      );
    });
  });

  // `[none]` is how a verb's meaning is marked, so only the rules for one speak of it.
  test.each(PARTS_OF_SPEECH)(
    'gives the rules for a verb’s prepositions only to a verb: %s',
    (partOfSpeech) => {
      const { system } = examplesPrompt({ ...sefer, partOfSpeech });
      expect(system.includes('[none]')).toBe(partOfSpeech === 'verb');
    },
  );

  test.each([
    ['noun', 'listed or the plural'],
    ['verb', 'listed or another person or tense'],
    ['adjective', 'listed or agreeing with'],
    ['preposition', 'listed or with a pronoun ending'],
    ['adverb', 'Its form never changes'],
    ['phrase', 'Its form never changes'],
    ['other', 'from the forms listed.'],
  ] as const)('gives the rule for how the form varies: %s', (partOfSpeech, rule) => {
    expect(examplesPrompt({ ...sefer, partOfSpeech }).system).toContain(rule);
  });
});

describe('toExamples', () => {
  const kept = { hebrew: 'קראתי ספר', english: 'I read a book' };

  test('keeps each example, trimmed', () => {
    expect(
      toExamples({ examples: [kept, { hebrew: ' ספר בישול ', english: 'cookbook ' }] }, sefer),
    ).toEqual([kept, { hebrew: 'ספר בישול', english: 'cookbook' }]);
  });

  test('keeps no more than six examples, counting those that pass the guards', () => {
    const books = [
      'ספר אחד',
      'שני ספרים',
      'שלושה ספרים',
      'ארבעה ספרים',
      'חמישה ספרים',
      'שישה ספרים',
      'שבעה ספרים',
    ].map((hebrew) => ({ hebrew, english: 'books' }));
    const dropped = { hebrew: 'קראתי <b>ספר</b>', english: 'I read a book' };
    expect(toExamples({ examples: [dropped, ...books] }, sefer)).toEqual(books.slice(0, 6));
  });

  test('is empty when Claude wrote none', () => {
    expect(toExamples({ examples: [] }, sefer)).toEqual([]);
  });

  test('leaves out one the card already has', () => {
    const cookbook = { hebrew: 'ספר בישול', english: 'cookbook' };
    const asked = { ...sefer, examples: [{ hebrew: kept.hebrew, english: 'My own.' }] };
    expect(toExamples({ examples: [kept, cookbook] }, asked)).toEqual([cookbook]);
  });

  describe('for an example', () => {
    test.each([
      ['niqqud', { hebrew: 'קָרָאתִי סֵפֶר', english: 'I read a book' }],
      ['an ampersand in the English', { hebrew: 'ספר ומחברת', english: 'a book & a notebook' }],
      ['Hebrew in the English', { hebrew: 'קראתי ספר', english: 'I read a ספר' }],
      ['parentheses in the English', { hebrew: 'קראתי ספר', english: 'I read (a) book' }],
    ])('drops one with %s, keeping the rest', (_, example) => {
      expect(toExamples({ examples: [example, kept] }, sefer)).toEqual([kept]);
    });
  });
});

describe('writeExamples', () => {
  test('sends the prompt, and answers with what passes the guards', async () => {
    const kept = { hebrew: 'אני קורא ספר מעניין.', english: 'I’m reading an interesting book.' };
    const pointed = { hebrew: 'קָרָאתִי סֵפֶר.', english: 'I read a book.' };
    const text = JSON.stringify({ examples: [kept, pointed] });
    const { create } = fakeClaude(claudeMessage('end_turn', [textBlock(text)]));
    expect(await writeExamples(sefer, { create })).toEqual([kept]);
    const { system, user } = examplesPrompt(sefer);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ system, messages: [{ role: 'user', content: user }] }),
    );
  });
});
