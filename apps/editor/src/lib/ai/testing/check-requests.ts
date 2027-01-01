// Real notes as the check is asked about them.

import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { CheckRequest } from '../note-text.ts';

// כלב as Anki holds it, with an image and audio, and an image in its tricky form's prompt.
export const kelev: CheckRequest = {
  partOfSpeech: 'noun',
  fields: fromAnkiFields(realNote('כלב')),
};

// ללכת as Anki holds it, two meanings with a preposition and two with none.
export const lalechet: CheckRequest = {
  partOfSpeech: 'verb',
  fields: fromAnkiFields(realNote('ללכת')),
};

export const kelevWithExamples: CheckRequest = {
  ...kelev,
  fields: {
    ...kelev.fields,
    examples:
      '<bdi lang="he">ה<b>כלב</b> שלי גדולה.</bdi><span class="sep"> — </span>' +
      '<span lang="en">My dog is big.</span><br><bdi lang="he">יש לי <b>כלב</b>.</bdi>',
  },
};
