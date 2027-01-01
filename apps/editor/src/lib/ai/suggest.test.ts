import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { claudeMessage, fakeClaude, textBlock } from '@anki-hebrew/claude/testing/fake-claude.ts';
import { PARTS_OF_SPEECH } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, guidanceText } from '#lib/field-help.ts';
import { suggest, suggestPrompt, toSuggestions } from './suggest.ts';

const sefer: SuggestRequest = {
  word: 'ספר',
  wordPointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }, { english: '(archaic) a writing' }],
  forms: [],
  examples: [],
};

const lishmor: SuggestRequest = {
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

describe('suggestPrompt', () => {
  test('gives the word with its meanings, and leaves out blank niqqud', () => {
    expect(suggestPrompt({ ...sefer, wordPointed: ' ' }).user).toBe(
      ['Word: ספר', 'Part of speech: noun', 'Meanings:', '- book', '- (archaic) a writing'].join(
        '\n',
      ),
    );
  });

  test('gives the help for the part of speech', () => {
    const { system } = suggestPrompt(lishmor);
    expect(system).toContain(guidanceText(FIELD_HELP.examples.verb));
  });

  describe('for a verb', () => {
    test('numbers its meanings, each with its preposition', () => {
      expect(suggestPrompt(lishmor).user).toBe(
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
    expect(suggestPrompt({ ...sefer, meanings }).user).toMatch(/\nMeanings:\n- book$/);
  });

  describe('with examples on the card', () => {
    test('lists them last, and says to add to them', () => {
      const examples = [{ hebrew: 'ספר חדש.', english: 'A new book.' }];
      const { system, user } = suggestPrompt({ ...sefer, examples });
      expect(user).toMatch(/\nExamples already on the card:\n- ספר חדש\. \| A new book\.$/);
      expect(system).toContain('The card already has examples');
      expect(suggestPrompt(sefer).system).not.toContain('The card already has examples');
    });
  });

  describe('with forms', () => {
    test('lists each after the meanings, with its label where it has one', () => {
      const { user } = suggestPrompt({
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
      const { system } = suggestPrompt({ ...sefer, partOfSpeech });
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
    expect(suggestPrompt({ ...sefer, partOfSpeech }).system).toContain(rule);
  });
});

describe('toSuggestions', () => {
  const kept = {
    examples: [{ hebrew: 'קראתי ספר', english: 'I read a book' }],
  };

  test('keeps each example, trimmed', () => {
    expect(
      toSuggestions(
        {
          examples: [...kept.examples, { hebrew: ' ספר בישול ', english: 'cookbook ' }],
        },
        sefer,
      ),
    ).toEqual({
      examples: [
        { hebrew: 'קראתי ספר', english: 'I read a book' },
        { hebrew: 'ספר בישול', english: 'cookbook' },
      ],
    });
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
    expect(toSuggestions({ examples: [dropped, ...books] }, sefer).examples).toEqual(
      books.slice(0, 6),
    );
  });

  test('leaves out the examples when Claude wrote none', () => {
    expect(toSuggestions({ examples: [] }, sefer)).toEqual({});
  });

  test('leaves out one the card already has', () => {
    const [held] = kept.examples;
    const cookbook = { hebrew: 'ספר בישול', english: 'cookbook' };
    const asked = { ...sefer, examples: [{ hebrew: held?.hebrew ?? '', english: 'My own.' }] };
    expect(toSuggestions({ examples: [...kept.examples, cookbook] }, asked)).toEqual({
      examples: [cookbook],
    });
  });

  describe('for an example', () => {
    test.each([
      ['niqqud', { hebrew: 'קָרָאתִי סֵפֶר', english: 'I read a book' }],
      ['an ampersand in the English', { hebrew: 'ספר ומחברת', english: 'a book & a notebook' }],
      ['Hebrew in the English', { hebrew: 'קראתי ספר', english: 'I read a ספר' }],
      ['parentheses in the English', { hebrew: 'קראתי ספר', english: 'I read (a) book' }],
    ])('drops one with %s, keeping the rest', (_, example) => {
      expect(toSuggestions({ examples: [example, ...kept.examples] }, sefer).examples).toEqual(
        kept.examples,
      );
    });
  });
});

describe('suggest', () => {
  test('sends the prompt, and answers with what passes the guards', async () => {
    const kept = { hebrew: 'אני קורא ספר מעניין.', english: 'I’m reading an interesting book.' };
    const pointed = { hebrew: 'קָרָאתִי סֵפֶר.', english: 'I read a book.' };
    const text = JSON.stringify({ examples: [kept, pointed] });
    const { create } = fakeClaude(claudeMessage('end_turn', [textBlock(text)]));
    expect(await suggest(sefer, { create })).toEqual({ examples: [kept] });
    const { system, user } = suggestPrompt(sefer);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ system, messages: [{ role: 'user', content: user }] }),
    );
  });
});
