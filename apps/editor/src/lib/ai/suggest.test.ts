import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { FIELD_HELP, guidanceText } from '#lib/field-help.ts';
import { suggest, suggestPrompt, toSuggestions } from './suggest.ts';

const sefer: SuggestRequest = {
  word: 'ספר',
  pointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }, { english: '(archaic) a writing' }],
  forms: [],
};

const lishmor: SuggestRequest = {
  word: 'לשמור',
  pointed: 'לִשְׁמֹר',
  partOfSpeech: 'verb',
  meanings: [
    { english: 'to keep', preposition: 'את' },
    { english: 'to guard, look after', preposition: 'על' },
  ],
  forms: [],
};

const seferHomographs: Homograph[] = [
  { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
  { pointed: 'סָפַר', form: 'past for he', partOfSpeech: 'verb', definitions: ['to count'] },
  { pointed: 'סְפָר', partOfSpeech: 'noun', definitions: ['border, frontier'] },
];

describe('suggestPrompt', () => {
  describe('with homographs', () => {
    const request = suggestPrompt(sefer, seferHomographs);

    test('lists them with their meanings', () => {
      expect(request.user).toBe(
        [
          'Word: ספר',
          'With niqqud: סֵפֶר',
          'Part of speech: noun',
          'Meanings:',
          '- book',
          '- (archaic) a writing',
          'Without niqqud, its spelling could also be:',
          '- סַפָּר (noun): barber',
          '- סָפַר (verb): to count',
          '- סְפָר (noun): border, frontier',
        ].join('\n'),
      );
    });

    test('gives the editor’s help for each field', () => {
      expect(request.system).toContain(guidanceText(FIELD_HELP.examples.noun));
      expect(request.system).toContain(guidanceText(FIELD_HELP.writingHint.noun));
      expect(request.system).toContain(guidanceText(FIELD_HELP.readingHint.noun));
    });

    test('asks for a reading hint', () => {
      expect(request.schema.safeParse({ examples: [], writingHint: null }).success).toBe(false);
    });
  });

  describe('without homographs', () => {
    const request = suggestPrompt({ ...sefer, pointed: '' }, []);

    test('neither lists any nor asks for a reading hint', () => {
      expect(request.user).toBe(
        ['Word: ספר', 'Part of speech: noun', 'Meanings:', '- book', '- (archaic) a writing'].join(
          '\n',
        ),
      );
      expect(request.system).not.toContain('Reading hint');
      expect(request.schema.parse({ examples: [], writingHint: null })).toEqual({
        examples: [],
        writingHint: null,
      });
    });
  });

  test('gives the help for the part of speech', () => {
    const { system } = suggestPrompt(lishmor, []);
    expect(system).toContain(guidanceText(FIELD_HELP.examples.verb));
    expect(system).toContain(guidanceText(FIELD_HELP.writingHint.verb));
  });

  describe('for a verb', () => {
    const request = suggestPrompt(lishmor, []);

    test('numbers its meanings, each with its preposition', () => {
      expect(request.user).toBe(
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

    test('asks for a sentence per preposition, using it before an object', () => {
      expect(request.system).toContain(
        'Every meaning with one gets a sentence of its own, using the verb with that preposition ' +
          'right before an object',
      );
      expect(request.system).toContain('Meanings with different prepositions never share');
    });

    test('asks for את to show, and for ל, ב and מ to join the next word', () => {
      expect(request.system).toContain('so את appears: “ראיתי את הסרט.”, not “ראיתי סרט.”');
      expect(request.system).toContain('ל, ב and מ join the next word');
    });
  });

  test('gives another part of speech’s meanings without a preposition', () => {
    const { user, system } = suggestPrompt(
      { ...sefer, meanings: [{ english: 'book', preposition: 'את' }] },
      [],
    );
    expect(user).toContain('Meanings:\n- book');
    expect(user).not.toContain('[את]');
    expect(system).not.toContain('so את appears');
  });

  describe('with forms', () => {
    test('lists each after the meanings, with its label where it has one', () => {
      const { user } = suggestPrompt(
        {
          ...sefer,
          pointed: '',
          partOfSpeech: 'other',
          forms: [
            { label: 'f', form: 'שְׁתַּיִם' },
            { label: '', form: 'שְׁנֵי' },
          ],
        },
        [],
      );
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

  describe('for the examples', () => {
    test('asks for one sentence per use, and at most six', () => {
      const { system } = suggestPrompt(sefer, []);
      expect(system).toContain('each shows a use of the word the others don’t');
      expect(system).toContain('Write one for each distinct meaning, in their order');
      expect(system).toContain('Meanings that are shades of one sense share a sentence');
      expect(system).toContain('With only one meaning left, write two, the second using it');
      expect(system).toContain('only puts a use already shown in another form repeats it');
      expect(system).toContain('Never write more than 6.');
    });

    test('asks for full sentences, punctuated in both languages', () => {
      const { system } = suggestPrompt(sefer, []);
      expect(system).toContain('full sentences a native speaker would say');
      expect(system).toContain('End every sentence with `.`, `?` or `!`, in Hebrew and in English');
    });

    test('pitches everything but the word at the learner’s level', () => {
      const { system } = suggestPrompt(sefer, []);
      expect(system).toContain('The learner’s Hebrew is around A1');
      expect(system).toContain('one short clause of about three to six words');
      expect(system).toContain('Let the word do the work, not a place or object beside it');
    });

    test.each([
      ['noun', 'listed or the plural, or ה, ב, ל, מ or ו before it.'],
      [
        'verb',
        'listed or another person or tense, or the infinitive after a verb like רוצה or צריך.',
      ],
      ['adjective', 'listed or agreeing with a feminine or a plural noun.'],
      ['preposition', 'listed or with a pronoun ending.'],
      ['adverb', 'Its form never changes, so make each sentence a different kind'],
      ['phrase', 'Its form never changes, so make each sentence a different kind'],
      ['other', 'whichever fits a simple sentence, from the forms listed.'],
    ] as const)('says how a %s varies', (partOfSpeech, line) => {
      expect(suggestPrompt({ ...sefer, partOfSpeech }, []).system).toContain(line);
    });

    test('asks for a new form in each further sentence, not every form', () => {
      const { system } = suggestPrompt(sefer, []);
      expect(system).toContain('You needn’t show every form. Just don’t repeat one');
    });
  });
});

describe('toSuggestions', () => {
  const kept = {
    examples: [{ hebrew: 'קראתי ספר', english: 'I read a book' }],
    writingHint: 'a thing you read',
    readingHint: 'ספר טוב',
  };

  test('keeps each example, trimmed', () => {
    expect(
      toSuggestions({
        ...kept,
        examples: [...kept.examples, { hebrew: ' ספר בישול ', english: 'cookbook ' }],
      }),
    ).toEqual({
      examples: [
        { hebrew: 'קראתי ספר', english: 'I read a book' },
        { hebrew: 'ספר בישול', english: 'cookbook' },
      ],
      writingHint: 'a thing you read',
      readingHint: 'ספר טוב',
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
    expect(toSuggestions({ ...kept, examples: [dropped, ...books] }).examples).toEqual(
      books.slice(0, 6),
    );
  });

  test('leaves out what Claude answered null or nothing for', () => {
    expect(toSuggestions({ examples: [], writingHint: null })).toEqual({});
    expect(toSuggestions({ ...kept, writingHint: null, readingHint: null })).toEqual({
      examples: kept.examples,
    });
  });

  describe('for an example', () => {
    test.each([
      ['markup in the Hebrew', { hebrew: 'קראתי <b>ספר</b>', english: 'I read a book' }],
      ['an ampersand in the English', { hebrew: 'ספר ומחברת', english: 'a book & a notebook' }],
      ['a line break', { hebrew: 'קראתי\nספר', english: 'I read a book' }],
      ['niqqud', { hebrew: 'קָרָאתִי סֵפֶר', english: 'I read a book' }],
      ['English in the Hebrew', { hebrew: 'קראתי book', english: 'I read a book' }],
      ['Hebrew in the English', { hebrew: 'קראתי ספר', english: 'I read a ספר' }],
      ['parentheses in the English', { hebrew: 'קראתי ספר', english: 'I read (a) book' }],
      ['a blank side', { hebrew: 'קראתי ספר', english: ' ' }],
    ])('drops one with %s, keeping the rest', (_, example) => {
      expect(toSuggestions({ ...kept, examples: [example, ...kept.examples] }).examples).toEqual(
        kept.examples,
      );
    });
  });

  describe('for the writing hint', () => {
    test.each([
      ['Hebrew, which gives the answer away', 'not ספרון'],
      ['markup', 'a <i>book</i>'],
      ['a line break', 'a thing\nyou read'],
      ['nothing but space', ' '],
    ])('drops one with %s', (_, writingHint) => {
      expect(toSuggestions({ ...kept, writingHint })).not.toHaveProperty('writingHint');
    });
  });

  describe('for the reading hint', () => {
    test.each([
      ['English, which translates', 'ספר (book)'],
      ['niqqud', 'קָרָאתִי סֵפֶר'],
      ['no Hebrew', '...'],
      ['markup', 'קראתי <b>ספר</b>'],
    ])('drops one with %s', (_, readingHint) => {
      expect(toSuggestions({ ...kept, readingHint })).not.toHaveProperty('readingHint');
    });
  });
});

describe('suggest', () => {
  test('sends the prompt, and answers with what passes the guards', async () => {
    const { create } = fakeClaude(suggestSefer);
    expect(await suggest(sefer, seferHomographs, { create })).toEqual({
      examples: [
        { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
        { hebrew: 'ספר בישול', english: 'cookbook' },
        { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
      ],
      readingHint: 'קראתי ספר',
    });
    const { system, user } = suggestPrompt(sefer, seferHomographs);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ system, messages: [{ role: 'user', content: user }] }),
    );
  });
});
