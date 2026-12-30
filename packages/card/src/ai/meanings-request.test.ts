import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { describe, expect, test } from 'vitest';
import type { MeaningLine } from '../meanings/line.ts';
import { offered } from '../testing/meaning-lines.ts';
import { isAboutSameWord, meaningsImprovement, meaningsRequest } from './meanings-request.ts';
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
  function blocked(reason: string) {
    return { kind: 'blocked', reason };
  }

  test.each<[string, MeaningLine[], object]>([
    ['a definition Claude hasn’t been asked about', [offered('to mean')], possible],
    ['a typed meaning with no preposition', [{ english: 'to talk' }], possible],
    [
      'a checked one with no preposition',
      [offered('to mean', { checked: true, claude: {} })],
      possible,
    ],
    ['only an unchecked one with no preposition', [offered('to mean', { claude: {} })], done],
    [
      'a typed meaning whose preposition Claude chose',
      [{ english: 'to talk', preposition: 'עם', claude: {} }],
      done,
    ],
    [
      'every preposition chosen by the learner',
      [{ english: 'to talk', preposition: 'עם' }],
      blocked('Each meaning already has its preposition.'),
    ],
    ['nothing but a blank row', [{ english: '' }], blocked('Type a meaning first.')],
  ])('for a verb, with %s', (_, meanings, expected) => {
    expect(meaningsImprovement({ word: 'לדבר', partOfSpeech: 'verb', meanings })).toEqual(expected);
  });

  test.each<[string, MeaningLine[], object]>([
    ['a definition Claude hasn’t been asked about', [offered('wing')], possible],
    ['only one Claude answered about', [offered('wing', { checked: true, claude: {} })], done],
    [
      'only a typed meaning',
      [{ english: 'wing' }],
      blocked('Claude improves only the meanings from Wiktionary.'),
    ],
  ])('for a noun, with %s', (_, meanings, expected) => {
    expect(meaningsImprovement({ word: 'כנף', partOfSpeech: 'noun', meanings })).toEqual(expected);
  });

  test('asks for the word, then the part of speech', () => {
    const typed = { partOfSpeech: undefined, meanings: [{ english: 'wing' }] };
    expect(meaningsImprovement({ ...typed, word: ' ' })).toEqual(blocked('Type the word first.'));
    expect(meaningsImprovement({ ...typed, word: 'כנף' })).toEqual(
      blocked('Choose the part of speech first.'),
    );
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
