import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import { describe, expect, test } from 'vitest';
import { withoutRecordings } from './recording-messages.ts';

const dag = { unpointed: 'דג', pointed: 'דָּג' };
const lalechet = { unpointed: 'ללכת', pointed: 'לָלֶכֶת' };
const halach = { unpointed: 'הלך', pointed: 'הָלַךְ' };
const recording: Attachment = { kind: 'stored', filename: 'pronunciation_he_הלך.mp3' };

const noun = {
  word: dag,
  verbPast: undefined,
  audio: { word: undefined, verbPast: undefined },
  listeningOn: true,
};
const verb = { ...noun, word: lalechet, verbPast: halach };

describe('withoutRecordings', () => {
  test.each([
    [
      'a word with niqqud',
      noun,
      { message: 'Without a recording, Anki will read the word aloud.', readAloud: 'דָּג' },
    ],
    [
      'a word without niqqud',
      { ...noun, word: { ...dag, pointed: ' ' } },
      { message: 'To get a Listening card too, attach a recording or type the word with niqqud.' },
    ],
    [
      'a word without niqqud while Listening is off',
      { ...noun, word: { ...dag, pointed: '' }, listeningOn: false },
      {
        message: 'To hear the word on your cards, attach a recording or type the word with niqqud.',
      },
    ],
    ['no word yet', { ...noun, word: { unpointed: ' ', pointed: '' } }, undefined],
  ])('for %s', (_, recordable, word) => {
    expect(withoutRecordings(recordable)).toEqual({ word, verbPast: undefined });
  });

  test.each([
    [
      'niqqud on both forms',
      verb,
      {
        word: {
          message: 'Without recordings, Anki will read the infinitive and the past aloud.',
          readAloud: 'לָלֶכֶת הָלַךְ',
        },
      },
    ],
    [
      'niqqud on only the infinitive',
      { ...verb, verbPast: { ...halach, pointed: ' ' } },
      {
        word: {
          message: 'Without a recording, Anki will read the infinitive aloud.',
          readAloud: 'לָלֶכֶת',
        },
        verbPast: { message: 'Type the past with niqqud, and Anki will read the past aloud too.' },
      },
    ],
    [
      'no niqqud',
      { ...verb, word: { ...lalechet, pointed: '' }, verbPast: { ...halach, pointed: '' } },
      {
        word: {
          message:
            'To get a Listening card too, attach a recording or type the infinitive with niqqud.',
        },
      },
    ],
    [
      'a recording of only the infinitive',
      { ...verb, audio: { word: recording, verbPast: undefined } },
      {
        verbPast: {
          message: 'Without a recording of the past, Anki will play only the infinitive.',
        },
      },
    ],
    [
      'a recording of only the past',
      { ...verb, audio: { word: undefined, verbPast: recording } },
      {
        word: { message: 'Without a recording of the infinitive, Anki will play only the past.' },
      },
    ],
  ])('for a verb with %s', (_, recordable, expected) => {
    // The box of a form that has a recording doesn't show its message.
    const { word, verbPast } = withoutRecordings(recordable);
    expect({ word: recordable.audio.word ? undefined : word, verbPast }).toEqual(expected);
  });
});
