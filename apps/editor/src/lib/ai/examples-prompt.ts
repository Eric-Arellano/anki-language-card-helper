// The examples of “Write with Claude”: what the prompt says of them, their part of the answer, and
// the guard on it.

import type { Example } from '@anki-hebrew/card/examples.ts';
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { z } from 'zod';
import { FIELD_HELP, guidanceText } from '#lib/field-help.ts';
import { LEARNER_LEVEL } from './learner-level.ts';
import { isPlainLine, isUnpointedHebrew } from './plain-text.ts';

export const examplesSchema = z.array(z.object({ hebrew: z.string(), english: z.string() }));

// Only a backstop, enforced on the answer too: the prompt asks for a sentence per use, and a verb
// can have a line per preposition. A row per example soon gets noisy.
// *Rejected: 4, because a verb with a few prepositions then lost a line's only example.*
const MAX_EXAMPLES = 6;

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

// The rules for which preposition a meaning takes are `verb-prepositions.ts`'s, and the learner has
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

export function examplesRules(partOfSpeech: PartOfSpeech): string {
  return (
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
    '`hebrew`, and a natural English translation in `english`, without parentheses.'
  );
}

function isValidExample({ hebrew, english }: Example): boolean {
  return (
    isUnpointedHebrew(hebrew) &&
    isPlainLine(english) &&
    !hasHebrewLetters(english) &&
    !/[()]/.test(english)
  );
}

/** The examples that pass the guards, trimmed. */
export function keptExamples(examples: readonly Example[]): Example[] {
  return examples
    .filter(isValidExample)
    .slice(0, MAX_EXAMPLES)
    .map(({ hebrew, english }) => ({ hebrew: hebrew.trim(), english: english.trim() }));
}
