import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { describe, expect, test } from 'vitest';
import type { MeaningLine } from '../meanings/line.ts';
import { withLineSeparated } from '../meanings/separate-and-combine.ts';
import { offered, swap } from '../testing/meaning-lines.ts';
import {
  isAboutSameWord,
  meaningsAnswered,
  meaningsImprovement,
  meaningsRequest,
} from './meanings-request.ts';
import type { MeaningsRequest } from './requests.ts';

const diber = realEntry('דיבר', 'verb');

describe('meaningsRequest', () => {
  test('sends the filled meanings, trimmed, and the picked verb’s prepositions', () => {
    expect(
      meaningsRequest(
        {
          partOfSpeech: 'verb',
          word: ' לחכות ',
          pointed: 'לְחַכּוֹת ',
          meanings: [
            { english: ' to await ', preposition: 'ל' },
            { english: ' ' },
            { english: 'to await' },
          ],
        },
        realEntry('חיכה', 'verb'),
      ),
    ).toEqual({
      partOfSpeech: 'verb',
      word: 'לחכות',
      pointed: 'לְחַכּוֹת',
      meanings: [{ english: 'to await', preposition: 'ל' }, { english: 'to await' }],
      dictionaryDefinitions: [{ english: 'to wait, wait for [with לְ־ ‘for’]', isCovered: true }],
      dictionaryPrepositions: ['ל'],
    });
  });

  describe('with a definition', () => {
    const speak = offered('to speak (say words)');

    test.each<[string, MeaningLine, MeaningsRequest['dictionaryDefinitions'][number]]>([
      ['only offered', speak, { english: speak.key, isCovered: false }],
      ['checked', { ...speak, checked: true }, { english: speak.key, isCovered: false }],
      ['typed word for word', { english: speak.key }, { english: speak.key, isCovered: false }],
      [
        'given a preposition',
        { ...speak, checked: true, preposition: 'עם' },
        { english: speak.key, isCovered: false, preposition: 'עם' },
      ],
      [
        'edited, then unchecked',
        { ...speak, english: 'to speak up' },
        { english: speak.key, isCovered: false },
      ],
      [
        'checked, then emptied',
        { ...speak, english: '', checked: true },
        { english: speak.key, isCovered: false },
      ],
      [
        'unchecked since Claude answered about it',
        { ...speak, claude: {} },
        { english: speak.key, isCovered: true },
      ],
    ])('%s, sends it, and no line', (_, line, expected) => {
      const request = meaningsRequest(
        { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [line] },
        diber,
      );
      expect(request.dictionaryDefinitions).toEqual([expected]);
      expect(request.meanings).toEqual([]);
    });

    test.each<[string, MeaningLine]>([
      ['edited', { ...speak, english: 'to speak up', checked: true }],
      ['Claude answered about', { ...speak, english: 'to speak', checked: true, claude: {} }],
      ['whose wording Claude kept', { ...speak, checked: true, claude: {} }],
    ])('%s, sends the line in its place', (_, line) => {
      const request = meaningsRequest(
        { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [line] },
        diber,
      );
      expect(request.dictionaryDefinitions).toEqual([{ english: speak.key, isCovered: true }]);
      expect(request.meanings).toEqual([{ english: line.english }]);
    });
  });

  describe('with an entry that isn’t a verb', () => {
    test('sends its definitions, as the editor lists them, but no prepositions', () => {
      const kelev = realEntry('כלב', 'noun');
      const request = meaningsRequest(
        { partOfSpeech: 'noun', word: 'כלב', pointed: '', meanings: [] },
        kelev,
      );
      expect(request.dictionaryDefinitions).toEqual(
        kelev.definitions.map((english) => ({ english, isCovered: true })),
      );
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });

  describe('with a word that is no longer a verb', () => {
    test('sends no preposition, neither one chosen before nor the entry’s', () => {
      const chika = realEntry('חיכה', 'verb');
      const [toWait = ''] = chika.definitions;
      const meanings: MeaningLine[] = [
        { english: 'to await', preposition: 'ל' },
        offered(toWait, { preposition: 'ל' }),
      ];
      const request = meaningsRequest(
        { partOfSpeech: 'other', word: 'לחכות', pointed: '', meanings },
        chika,
      );
      expect(request.meanings).toEqual([{ english: 'to await' }]);
      expect(request.dictionaryDefinitions).toEqual([{ english: toWait, isCovered: false }]);
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });

  describe('with no entry', () => {
    test('sends no definitions or prepositions', () => {
      const request = meaningsRequest(
        { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [] },
        undefined,
      );
      expect(request.dictionaryDefinitions).toEqual([]);
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });
});

describe('meaningsImprovement', () => {
  const possible = { kind: 'possible' };
  const done = { kind: 'done' };
  const verb = { word: 'לדבר', pointed: 'לְדַבֵּר', partOfSpeech: 'verb' } as const;
  const noun = { word: 'כנף', pointed: 'כָּנָף', partOfSpeech: 'noun' } as const;
  type Word = { word: string; pointed: string; partOfSpeech: 'verb' | 'noun' };

  function blocked(reason: string) {
    return { kind: 'blocked', reason };
  }

  /** What is left to improve in `now`, once Claude answered about `word` with `lines`. */
  function leftAfter(word: Word, lines: MeaningLine[], now: MeaningLine[], nowWord: Word = word) {
    const answered = meaningsAnswered(
      meaningsRequest({ ...word, meanings: lines }, undefined),
      lines,
    );
    return meaningsImprovement({ ...nowWord, meanings: now, answered });
  }

  describe('before Claude answers', () => {
    test.each<[string, Word, MeaningLine[]]>([
      ['a noun’s typed meaning, as a word opened from Anki has', noun, [{ english: 'wing' }]],
      ['a verb’s, with its preposition', verb, [{ english: 'to talk', preposition: 'עם' }]],
      ['a definition not checked', noun, [offered('wing')]],
      ['a line from Claude’s answer in another window', noun, [offered('wing', { claude: {} })]],
    ])('is possible for %s', (_, word, meanings) => {
      expect(meaningsImprovement({ ...word, meanings, answered: undefined })).toEqual(possible);
    });

    test('asks for the word, then the part of speech, then a meaning', () => {
      const nothing = { pointed: '', meanings: [{ english: '' }], answered: undefined };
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
      otherWording: { source: 'wiktionary', english: 'a wing of a building' },
    });

    test.each<[string, MeaningLine[]]>([
      ['nothing', [typed, extra]],
      ['the order', [extra, typed]],
      ['which are checked', [typed, { ...extra, checked: true }]],
      ['which wording a typed meaning uses', [{ ...typed, english: 'wing' }, extra]],
      ['which wording a definition uses', [typed, { ...swap(extra), checked: true }]],
      ['a meaning removed', [extra]],
      ['a blank row', [typed, extra, { english: '' }]],
      ['an edit to a meaning off the card', [typed, { ...extra, english: 'annex' }]],
    ])('is done when the learner changes only: %s', (_, now) => {
      expect(leftAfter(noun, [typed, extra], now)).toEqual(done);
    });

    test.each<[string, MeaningLine[]]>([
      ['a meaning is reworded', [{ ...typed, english: 'bird wing' }, extra]],
      ['a meaning is added', [typed, extra, { english: 'flank' }]],
      ['an entry’s definition joins the list', [typed, extra, offered('side')]],
    ])('is possible again once %s', (_, now) => {
      expect(leftAfter(noun, [typed, extra], now)).toEqual(possible);
    });

    test('is possible again once the word, its niqqud or its part of speech changes', () => {
      expect(leftAfter(noun, [typed], [typed], verb)).toEqual(possible);
      expect(leftAfter(noun, [typed], [typed], { ...noun, pointed: 'כְּנָף' })).toEqual(possible);
    });

    test('counts what it was asked about as seen, even where Claude said nothing of it', () => {
      const asked = meaningsRequest({ ...noun, meanings: [{ english: 'wing' }] }, undefined);
      const meanings = [{ english: 'wing' }];
      const answered = meaningsAnswered(asked, meanings);
      expect(meaningsImprovement({ ...noun, meanings, answered })).toEqual(done);
    });

    test('is possible again once a meaning is reworded while Claude answers again', () => {
      const asked = meaningsRequest({ ...noun, meanings: [typed, extra] }, undefined);
      const meanings = [{ ...typed, english: 'bird wing' }, extra];
      const answered = meaningsAnswered(asked, meanings);
      expect(meaningsImprovement({ ...noun, meanings, answered })).toEqual(possible);
    });

    test('is done whether definitions are combined or separated', () => {
      const parts = [offered('wing', { claude: {} }), offered('flank', { claude: {} })];
      const combined = offered('wing', {
        english: 'wing, flank',
        checked: true,
        definitions: ['wing', 'flank'],
        claude: { english: 'wing, flank' },
        parts,
      });
      const separated = withLineSeparated([combined], combined);
      expect(leftAfter(noun, [combined], separated)).toEqual(done);
      expect(leftAfter(noun, separated, [combined])).toEqual(done);
    });

    describe('about a verb', () => {
      const talk: MeaningLine = {
        english: 'to talk',
        preposition: 'את',
        claude: { note: { preposition: 'את', instead: 'עם' } },
      };

      test('is done once the learner takes the preposition Claude would choose', () => {
        expect(leftAfter(verb, [talk], [{ ...talk, preposition: 'עם' }])).toEqual(done);
      });

      test('is possible again with any other preposition', () => {
        expect(leftAfter(verb, [talk], [{ ...talk, preposition: 'על' }])).toEqual(possible);
      });

      test('is possible while a meaning on the card has no preposition', () => {
        const unsure = offered('to mean', { claude: {} });
        expect(leftAfter(verb, [unsure], [unsure])).toEqual(done);
        const checked = { ...unsure, checked: true };
        expect(leftAfter(verb, [checked], [checked])).toEqual(possible);
      });
    });
  });
});

describe('isAboutSameWord', () => {
  const asked = meaningsRequest(
    { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [] },
    diber,
  );

  test('ignores a change to the niqqud, the meanings or a definition’s line', () => {
    const line = offered('to speak (say words)', { preposition: 'עם' });
    const meanings = [{ english: 'to talk' }, line];
    const now = meaningsRequest(
      { partOfSpeech: 'verb', word: 'לדבר', pointed: 'לְדַבֵּר', meanings },
      diber,
    );
    expect(isAboutSameWord(asked, now)).toBe(true);
  });

  test('tells another word, part of speech or entry apart', () => {
    expect(isAboutSameWord(asked, { ...asked, word: 'לספר' })).toBe(false);
    expect(isAboutSameWord(asked, { ...asked, partOfSpeech: 'noun' })).toBe(false);
    expect(isAboutSameWord(asked, { ...asked, dictionaryDefinitions: [] })).toBe(false);
  });
});
