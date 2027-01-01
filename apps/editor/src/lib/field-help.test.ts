import { SHOWN_FOR } from '@anki-hebrew/card/note/shown-fields.ts';
import { PARTS_OF_SPEECH_WITH_TRICKY_FORMS } from '@anki-hebrew/card/tricky-forms.ts';
import { describe, expect, test } from 'vitest';
import {
  FIELD_HELP,
  type FieldHelp,
  fieldDisplay,
  type Guidance,
  guidanceText,
  isGuidance,
  quotedParts,
} from './field-help.ts';

describe('FIELD_HELP', () => {
  const shownFor = {
    ...SHOWN_FOR,
    trickyForm1Prompt: PARTS_OF_SPEECH_WITH_TRICKY_FORMS,
    trickyForm1Answer: PARTS_OF_SPEECH_WITH_TRICKY_FORMS,
  };
  const helpByPartOfSpeech = Object.entries(FIELD_HELP).flatMap(([key, help]) =>
    isGuidance(help) ? [] : [[key as keyof typeof shownFor, help] as const],
  );
  const summaries = Object.values(FIELD_HELP)
    .flatMap((help: FieldHelp): Guidance[] => (isGuidance(help) ? [help] : Object.values(help)))
    .map(({ summary }) => summary);

  // A sentence's end may only come inside a quoted example, as in “נסענו ברכבת לחיפה.”
  test.each(summaries)('gives a summary of one sentence: %s', (summary) => {
    const unquoted = quotedParts(summary)
      .filter((part) => !part.quoted)
      .map((part) => part.text)
      .join('');
    expect(unquoted).toMatch(/^[^.?!]*[.?!]$/);
  });

  test.each(helpByPartOfSpeech)(
    'gives %s help for exactly the parts of speech showing it',
    (key, help) => {
      expect(Object.keys(help).sort()).toEqual([...shownFor[key]].sort());
    },
  );
});

describe('fieldDisplay', () => {
  test('gives a field the help for the part of speech', () => {
    expect(fieldDisplay('trickyForm1Answer', 'verb')).toEqual({
      label: 'Tricky form 1: Hebrew answer, with niqqud',
      help: FIELD_HELP.trickyForm1Answer.verb,
    });
  });

  describe('for a field with one help for every part of speech', () => {
    test('gives it that help', () => {
      expect(fieldDisplay('comments', 'noun').help).toBe(FIELD_HELP.comments);
    });
  });

  describe('for a part of speech the field has no help for', () => {
    test('gives none', () => {
      expect(fieldDisplay('forms', 'noun')).toEqual({ label: 'Other forms', help: undefined });
    });
  });

  describe('for a field the editor never shows', () => {
    test('gives only its name', () => {
      expect(fieldDisplay('root', 'verb')).toEqual({ label: 'Root' });
    });
  });
});

describe('guidanceText', () => {
  test('joins the summary and the example', () => {
    expect(guidanceText({ summary: 'Say it.', example: '“a” for b.' })).toBe(
      'Say it. For example, “a” for b.',
    );
  });

  describe('without an example', () => {
    test('gives the summary', () => {
      expect(guidanceText({ summary: 'Say it.' })).toBe('Say it.');
    });
  });
});

describe('quotedParts', () => {
  test('splits out each quoted example', () => {
    expect(quotedParts('For example, “ד־ב־ר” for לְדַבֵּר, or “a b”.')).toEqual([
      { text: 'For example, ', quoted: false },
      { text: 'ד־ב־ר', quoted: true },
      { text: ' for לְדַבֵּר, or ', quoted: false },
      { text: 'a b', quoted: true },
      { text: '.', quoted: false },
    ]);
  });

  describe('when a quote starts the text', () => {
    test('leaves out the empty part before it', () => {
      expect(quotedParts('“a”')).toEqual([{ text: 'a', quoted: true }]);
    });
  });

  describe('without quotes', () => {
    test('returns the whole text', () => {
      expect(quotedParts('plain')).toEqual([{ text: 'plain', quoted: false }]);
    });
  });
});
