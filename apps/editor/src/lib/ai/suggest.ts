// Claude's suggestions for the fields the dictionary can't fill. Only the word, its meanings, its
// forms and its homographs' meanings go in the request.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { Suggestions, SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import {
  askForStructured,
  type ClaudeMessages,
  type StructuredRequest,
} from '@anki-hebrew/claude/client.ts';
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import { z } from 'zod';
import { FIELD_HELP, guidanceText } from '#lib/field-help.ts';
import { homographLines } from './homographs.ts';
import { isPlainLine, isUnpointedHebrew } from './plain-text.ts';
import { REQUEST_SETTINGS } from './settings.ts';
import { verbMeaningLines } from './verb-prepositions.ts';

const exampleSchema = z.object({ hebrew: z.string(), english: z.string() });
const answerSchema = z.object({
  examples: z.array(exampleSchema),
  writingHint: z.string().nullable(),
});
// Asked for only when there are homographs to tell apart, so Claude never invents one.
const answerWithReadingSchema = answerSchema.extend({ readingHint: z.string().nullable() });

type Answer = z.infer<typeof answerSchema> & { readingHint?: string | null };

// Only a backstop, enforced on the answer too: the prompt asks for a sentence per use, and a verb
// can have a line per preposition. A row per example soon gets noisy.
// *Rejected: 4, because a verb with a few prepositions then lost a line's only example.*
const MAX_EXAMPLES = 6;

// Where my Hebrew is now, on the CEFR scale. Raise it as I learn, so examples grow with me.
const LEARNER_LEVEL = 'A1';

type FixedPartOfSpeech = 'adverb' | 'phrase';

// A menu, not a checklist: a second example should differ from the first, not cover every form.
// No ש before a noun, since it makes a second clause.
const OTHER_FORMS: Record<Exclude<PartOfSpeech, FixedPartOfSpeech>, string | null> = {
  noun: 'the plural, or ה, ב, ל, מ or ו before it',
  verb: 'another person or tense, or the infinitive after a verb like רוצה or צריך',
  adjective: 'agreeing with a feminine or a plural noun',
  preposition: 'with a pronoun ending',
  other: null,
};

function formVariety(partOfSpeech: PartOfSpeech): string {
  if (partOfSpeech === 'adverb' || partOfSpeech === 'phrase') {
    return 'Its form never changes, so make each sentence a different kind from the others.';
  }
  const options = OTHER_FORMS[partOfSpeech];
  return (
    'You needn’t show every form. Just don’t repeat one: each sentence after the first uses ' +
    'the word in a form the others haven’t, whichever fits a simple sentence, from the forms ' +
    (options === null ? 'listed.' : `listed or ${options}.`)
  );
}

// The rules for which preposition a meaning takes are `verb-prepositions.ts`'s, and the human has
// already chosen them, so this only asks for them to be shown.
const VERB_EXAMPLES =
  '- A verb’s meanings each end in the preposition it takes in that meaning, in brackets. ' +
  'Every meaning with one gets a sentence of its own, using the verb with that preposition ' +
  'right before an object, so the learner sees which meaning it gives. Meanings with different ' +
  'prepositions never share a sentence, though shades with the same one still may, and a ' +
  'meaning marked [none] has no object after the verb.\n' +
  '- Keep the preposition before a noun or a name, not joined to a pronoun as in אותו or עליו. ' +
  'For את, give the object ה or make it a name, so את appears: “ראיתי את הסרט.”, not ' +
  '“ראיתי סרט.” ל, ב and מ join the next word, as in “הלכתי לים.”\n';

// The card shows the hint right under the meanings, so one that restates them is only noise, and
// most words need none: the human found hints like “the everyday word for a friend, which also
// means boyfriend” for חבר, which says nothing its meanings didn't.
const WRITING_HINT =
  '- The card shows this right under the meanings, to someone recalling the Hebrew from them, ' +
  'so it only helps when they could reasonably answer with a different word. Most words need ' +
  'none: answer null unless another Hebrew word that a learner around ' +
  `${LEARNER_LEVEL} knows is a natural answer for these same meanings, as לבקש is for ` +
  '“to ask”. A rare, formal, literary or biblical synonym doesn’t count, nor does a word for ' +
  'another gender or number of the same thing.\n' +
  '- Answer null too when the meanings already tell the two apart, as “car (colloquial)” ' +
  'does.\n' +
  '- Never restate, reword or summarize the meanings, and never explain the English word. Say ' +
  'only what sets this word apart from the other one, like who or what it is used for, or the ' +
  'situation: “a question, not a favor”. For מורה, meaning “teacher”, answer null, not “the ' +
  'everyday word for a teacher”.\n' +
  '- Keep it to a few words, in English, with no Hebrew.';

export function suggestPrompt(
  { word, pointed, partOfSpeech, meanings, forms }: SuggestRequest,
  homographs: readonly Homograph[],
): StructuredRequest<Answer> {
  const withReading = homographs.length > 0;
  const system = [
    'You help someone learning Modern Hebrew write flashcards for one word, by filling in ' +
      'fields they would otherwise write themselves. Each field comes with the help they see.',
    '- Write the Hebrew of today’s Israel, as a native speaker says it, and without niqqud.\n' +
      '- Use the word in the sense its meanings give.\n' +
      '- Write plain text, with no HTML and no line breaks.',
    `Examples: ${guidanceText(FIELD_HELP.examples[partOfSpeech])}\n` +
      '- Write full sentences a native speaker would say in daily life, each about one thing: ' +
      'the word. Its sentence should show what the word means, and nothing else should compete ' +
      'with it for attention.\n' +
      `- The learner’s Hebrew is around ${LEARNER_LEVEL}. Keep everything but the word at that ` +
      'level: one short clause of about three to six words, a common verb, and no added ' +
      'detail like when, where or why unless it is what shows the meaning. A word beyond ' +
      `${LEARNER_LEVEL} is fine when the sentence needs it to be real, but use it only then.\n` +
      '- Let the word do the work, not a place or object beside it. For חתול, ' +
      '“החתול ישן.” (The cat is sleeping.) or “יש לי חתול.” (I have a cat.) beat ' +
      '“החתול ישן על הספה בסלון.” (The cat is sleeping on the sofa in the living room.), ' +
      'where the sofa and the room take over.\n' +
      `- ${formVariety(partOfSpeech)}\n` +
      '- A few good sentences beat many, and each shows a use of the word the others don’t. ' +
      'Write one for each distinct meaning, in their order, so its English shows which meaning ' +
      'it uses. Meanings that are shades of one sense share a sentence, and one marked archaic, ' +
      'obsolete or rare needs none. With only one meaning left, write two, the second using it ' +
      'another common way, like as the subject rather than the object, or with an infinitive ' +
      'after it. A sentence that only puts a use already shown in another form repeats it. ' +
      `Never write more than ${MAX_EXAMPLES}.\n` +
      (partOfSpeech === 'verb' ? VERB_EXAMPLES : '') +
      '- End every sentence with `.`, `?` or `!`, in Hebrew and in English. Put the Hebrew in ' +
      '`hebrew`, and a natural English translation in `english`, without parentheses.',
    `Writing hint: ${guidanceText(FIELD_HELP.writingHint[partOfSpeech])}\n${WRITING_HINT}`,
    ...(withReading
      ? [
          `Reading hint: ${guidanceText(FIELD_HELP.readingHint[partOfSpeech])}\n` +
            'Write it in Hebrew, with no English, so it tells the word apart from the other ' +
            'words its spelling could be, which are listed with it. Answer null when you can’t.',
        ]
      : []),
  ].join('\n\n');

  const user = [
    `Word: ${word}`,
    ...(pointed.trim() === '' ? [] : [`With niqqud: ${pointed}`]),
    `Part of speech: ${partOfSpeech}`,
    partOfSpeech === 'verb'
      ? `Meanings, each with its preposition:\n${verbMeaningLines(meanings)}`
      : `Meanings:\n${meanings.map(({ english }) => `- ${english}`).join('\n')}`,
    ...(forms.length === 0
      ? []
      : [
          `Forms:\n${forms
            .map(({ label, form }) => (label === '' ? `- ${form}` : `- ${label}: ${form}`))
            .join('\n')}`,
        ]),
    ...(withReading ? [homographLines(homographs)] : []),
  ].join('\n');

  return { system, user, schema: withReading ? answerWithReadingSchema : answerSchema };
}

function isValidExample({ hebrew, english }: Example): boolean {
  return (
    isUnpointedHebrew(hebrew) &&
    isPlainLine(english) &&
    !hasHebrewLetters(english) &&
    !/[()]/.test(english)
  );
}

/** What of `answer` passes the guards, as each field's input holds it. */
export function toSuggestions(answer: Answer): Suggestions {
  const examples = answer.examples
    .filter(isValidExample)
    .slice(0, MAX_EXAMPLES)
    .map(({ hebrew, english }) => ({ hebrew: hebrew.trim(), english: english.trim() }));
  const { writingHint, readingHint } = answer;
  return {
    ...(examples.length === 0 ? {} : { examples }),
    // Hebrew in the hint would give the answer away.
    ...(writingHint != null && isPlainLine(writingHint) && !hasHebrewLetters(writingHint)
      ? { writingHint: writingHint.trim() }
      : {}),
    // English in the hint would translate the word.
    ...(readingHint != null && isUnpointedHebrew(readingHint)
      ? { readingHint: readingHint.trim() }
      : {}),
  };
}

export async function suggest(
  request: SuggestRequest,
  homographs: readonly Homograph[],
  messages: ClaudeMessages,
): Promise<Suggestions> {
  return toSuggestions(
    await askForStructured(suggestPrompt(request, homographs), messages, REQUEST_SETTINGS),
  );
}
