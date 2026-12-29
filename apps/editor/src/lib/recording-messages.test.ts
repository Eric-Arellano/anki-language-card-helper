import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import { describe, expect, test } from 'vitest';
import { withoutRecordings } from './recording-messages.ts';

const dag = { unpointed: 'דג', pointed: 'דָּג' };
const lalechet = { unpointed: 'ללכת', pointed: 'לָלֶכֶת' };
const halach = { unpointed: 'הלך', pointed: 'הָלַךְ' };
const noAudio = { word: undefined, verbPast: undefined };
const recording: Attachment = { kind: 'stored', filename: 'pronunciation_he_הלך.mp3' };

function withoutNiqqud({ unpointed }: { unpointed: string }) {
  return { unpointed, pointed: ' ' };
}

describe('withoutRecordings', () => {
  describe('for a word with one form', () => {
    const noun = { word: dag, verbPast: undefined, audio: noAudio, listeningOn: true };

    test('says that Anki reads the word aloud', () => {
      expect(withoutRecordings(noun)).toEqual({
        word: {
          message: 'Without a recording, Anki will read the word aloud.',
          readAloud: 'דָּג',
        },
        verbPast: undefined,
      });
    });

    test.each([
      ['on', true, 'To get a Listening card too, attach a recording or type the word with niqqud.'],
      [
        'off',
        false,
        'To hear the word on your cards, attach a recording or type the word with niqqud.',
      ],
    ])('says what niqqud brings with Listening %s', (_, listeningOn, message) => {
      expect(withoutRecordings({ ...noun, word: withoutNiqqud(dag), listeningOn })).toEqual({
        word: { message },
        verbPast: undefined,
      });
    });

    test('says nothing before a word is typed', () => {
      expect(withoutRecordings({ ...noun, word: { unpointed: ' ', pointed: '' } })).toEqual({
        word: undefined,
        verbPast: undefined,
      });
    });
  });

  describe('for a verb with a past', () => {
    const verb = { word: lalechet, verbPast: halach, audio: noAudio, listeningOn: true };

    test('says once that Anki reads both forms aloud', () => {
      expect(withoutRecordings(verb)).toEqual({
        word: {
          message: 'Without recordings, Anki will read the infinitive and the past aloud.',
          readAloud: 'לָלֶכֶת הָלַךְ',
        },
        verbPast: undefined,
      });
    });

    test('asks for niqqud on the past once the infinitive has it', () => {
      expect(withoutRecordings({ ...verb, verbPast: withoutNiqqud(halach) })).toEqual({
        word: {
          message: 'Without a recording, Anki will read the infinitive aloud.',
          readAloud: 'לָלֶכֶת',
        },
        verbPast: {
          message: 'Type the past with niqqud, and Anki will read the past aloud too.',
        },
      });
    });

    test('asks for niqqud on the infinitive first', () => {
      expect(
        withoutRecordings({
          ...verb,
          word: withoutNiqqud(lalechet),
          verbPast: withoutNiqqud(halach),
        }),
      ).toEqual({
        word: {
          message:
            'To get a Listening card too, attach a recording or type the infinitive with niqqud.',
        },
        verbPast: undefined,
      });
    });

    test("says that the past's recording alone leaves the infinitive unsaid", () => {
      const { word } = withoutRecordings({ ...verb, audio: { ...noAudio, verbPast: recording } });
      expect(word).toEqual({
        message: 'Without a recording of the infinitive, Anki will play only the past.',
      });
    });

    test("says that the infinitive's recording alone leaves the past unsaid", () => {
      const { verbPast } = withoutRecordings({ ...verb, audio: { ...noAudio, word: recording } });
      expect(verbPast).toEqual({
        message: 'Without a recording of the past, Anki will play only the infinitive.',
      });
    });
  });
});
