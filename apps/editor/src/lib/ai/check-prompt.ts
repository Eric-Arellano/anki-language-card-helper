// What Claude is told when it checks a note, and the shape of its answer.

import { FIELDS, type FieldKey, type PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import type { StructuredRequest } from '@anki-hebrew/claude/client.ts';
import { z } from 'zod';
import { FIELD_HELP, guidanceText, VARIANTS_HELP } from '#lib/field-help.ts';
import { homographLines } from './homographs.ts';
import { type CheckRequest, noteText } from './note-text.ts';
import { PREPOSITION_RULES } from './verb-prepositions.ts';

// What a finding may name: the fields the human or Claude wrote, and the two a contradiction in the
// examples can call into question. The rest come from Wiktionary and are only context.
// `Meanings` may hold Wiktionary's definitions or Claude's wording, but the human chose each one.
export const JUDGED_FIELDS = [
  'meanings',
  'gender',
  'binyan',
  'writingHint',
  'readingHint',
  'variant1Prompt',
  'variant1Answer',
  'variant2Prompt',
  'variant2Answer',
  'examples',
  'comments',
] as const satisfies readonly FieldKey[];

export type JudgedField = (typeof JUDGED_FIELDS)[number];

// Claude names a field as the note shows it, by its Anki name.
const JUDGED_NAMES = JUDGED_FIELDS.map((key) => FIELDS[key].name) as [string, ...string[]];

// The descriptions reach Claude with the schema, so what each field holds is said once, here.
const answerSchema = z.object({
  findings: z
    .array(
      z.object({
        field: z.enum(JUDGED_NAMES).describe('The field the problem is in.'),
        problem: z.string().describe('One short English sentence saying what is wrong and why.'),
        rewrite: z
          .string()
          .nullable()
          .describe(
            'The corrected text of just the part that is wrong, or null when no rewrite fixes ' +
              'it. For an example, its whole Hebrew sentence, then ` — `, then its English. It ' +
              'must change something: a fix that leaves the text as it is means there is no ' +
              'problem. Any Hebrew without niqqud, since the learner points it from the ' +
              'dictionary.',
          ),
      }),
    )
    .describe('One finding per problem, in the order of the fields. Empty when there are none.'),
});

export type CheckAnswer = z.infer<typeof answerSchema>;

// A verb's own lines in the prompt, so another part of speech reads only what applies to it.
const VERB_STUDY =
  '- Each of a verb’s meanings ends in the preposition the verb takes in that meaning, in ' +
  'brackets, or [none], or [not chosen] where the learner hasn’t said which. The card asking for ' +
  'the Hebrew blanks each preposition for the learner to recall, and every other card shows it. ' +
  'No card shows [none] or [not chosen].\n';

const VERB_PREPOSITIONS =
  'What counts as a meaning’s preposition, by the same rules the examples were written by:\n' +
  `${PREPOSITION_RULES}\n` +
  'A rewrite of a meaning gives its English, then its preposition in brackets, like “to look ' +
  'after [על]”, or its English alone where the preposition is [not chosen].';

const VERB_FAULTS =
  '- A verb’s meaning paired with a preposition the verb doesn’t take in that sense.\n' +
  '- An example that uses the verb with a preposition that doesn’t match the meaning its English ' +
  'gives.\n';

const VERB_NON_FAULTS =
  '- A past in Answer pointed that belongs to another verb, where it is the one speakers use, like ' +
  '“אָמַר” for “לְהַגִּיד”.\n' +
  '- A preposition that fits where another would too. The learner chooses the one they want to ' +
  'practice.\n' +
  '- A meaning whose preposition is [not chosen]. The learner may leave it so, so never report ' +
  'that it is missing or say which it should be, nor report an example for showing it.\n' +
  '- An example with no את because its object is indefinite.\n' +
  '- A meaning with no example. The learner chooses the examples.\n';

function systemPrompt(partOfSpeech: PartOfSpeech): string {
  const isVerb = partOfSpeech === 'verb';
  return [
    'You review a flashcard note that someone learning Modern Hebrew made for one word, just ' +
      'before they save it to their deck. They will drill whatever it says for years, and as a ' +
      'learner they can’t easily tell when its Hebrew is off. So a mistake you miss costs them, ' +
      'but so does a false alarm, which wastes their time and teaches them to doubt what is ' +
      'right. Report only problems you are confident of. Most notes have none, and then the ' +
      'right answer is no findings.',

    'How the note is studied:\n' +
      '- One card shows the Hebrew without niqqud, with the Reading hint under it, and asks ' +
      'for its meaning.\n' +
      '- Another shows the Meanings, with the Writing hint beside them, and asks for ' +
      'the Hebrew.\n' +
      '- Each variant is a card of its own: its prompt is shown, in English, and its answer is ' +
      'the Hebrew to recall.\n' +
      '- Under the answer, Answer pointed shows the word with niqqud, after a noun the טוֹב that ' +
      'agrees with it, and after a verb its past for “he”, which the card asking for the Hebrew ' +
      'also asks for.\n' +
      '- The Examples show under the answer, each Hebrew sentence with its English under it.\n' +
      '- The Comments show under the answer too.\n' +
      (isVerb ? VERB_STUDY : '') +
      'The word, its niqqud, Gender, Binyan, Root and Forms come from Wiktionary. The learner ' +
      'chose each of the Meanings, whose wording may be their own, Wiktionary’s or Claude’s. ' +
      'The other fields have this help beside each. The learner wrote them, or had Claude suggest ' +
      'the Examples or Writing hint:\n' +
      `- Writing hint: ${guidanceText(FIELD_HELP.writingHint[partOfSpeech])}\n` +
      `- Reading hint: ${guidanceText(FIELD_HELP.readingHint[partOfSpeech])}\n` +
      `- Variants: ${VARIANTS_HELP}\n` +
      `- Examples: ${guidanceText(FIELD_HELP.examples[partOfSpeech])}\n` +
      `- Comments: ${guidanceText(FIELD_HELP.comments)}`,

    ...(isVerb ? [VERB_PREPOSITIONS] : []),

    'Look for these, and nothing else:\n' +
      '- A meaning in the Meanings that the word, as it is pointed, doesn’t have, such as ' +
      'one that belongs to another word with the same spelling.\n' +
      '- Hebrew in the Examples, the Reading hint or a variant’s answer that is wrong, or ' +
      'that a native speaker in today’s Israel wouldn’t say: a wrong word, a wrong agreement or ' +
      'preposition, or stilted phrasing.\n' +
      '- An example whose English doesn’t say what its Hebrew says.\n' +
      '- An example that uses the word in a sense the Meanings don’t give.\n' +
      (isVerb ? VERB_FAULTS : '') +
      '- A hint that gives its answer away: a Writing hint that holds the Hebrew word or ' +
      'one of its forms, or a Reading hint that translates the word. A Reading hint that ' +
      'reads just as well as one of the other words the spelling could be, when those are ' +
      'listed, fails too.\n' +
      '- A Writing hint that doesn’t tell the word apart from another Hebrew word, ' +
      'because it only restates or rewords the Meanings, like “the everyday word for a dog” for ' +
      '“dog”, or only says which sense of the English is meant. ' +
      'Say in the problem where it belongs instead, with no rewrite: a sense of the English goes ' +
      'in brackets in its meaning, like “bank (for money)”, since every card shows the Meanings.\n' +
      '- A meaning whose English has another sense just as everyday, which Hebrew says with ' +
      'another word, when nothing in its brackets or the Writing hint says which is meant. ' +
      'For בנק, “bank” alone could be a river bank, which is גדה, so its rewrite is “bank (for ' +
      'money)”. The rewrite is the meaning with the sense in brackets.\n' +
      '- A variant whose answer doesn’t answer its prompt.\n' +
      '- A Gender or Binyan that an example contradicts, like an adjective agreeing as if the ' +
      'noun were the other gender. Report it under the field you think is wrong.\n' +
      '- A comment that is wrong about the word, its usage or its spelling.',

    'Leave these alone:\n' +
      '- Niqqud. It comes from Wiktionary, so never comment on it, nor on where it is missing.\n' +
      '- The facts from Wiktionary, except where an example contradicts them as above.\n' +
      '- A blank field. Blank fields are left out below, and leaving one blank is the learner’s ' +
      'choice, so never ask for one to be filled.\n' +
      '- Hebrew that is correct and natural, even where you would have phrased it differently, ' +
      'and the choice of examples.\n' +
      '- A Reading hint in English that says what the word isn’t, such as “a noun, not ‘barber’”. ' +
      'It translates the other words, not this one. It needn’t rule out a listed word that a ' +
      'learner would hardly ever meet, like ספר as “frontier”, but it does need to rule out the ' +
      'common ones.\n' +
      '- A meaning that is right, however it is worded, and any meaning left out. The learner ' +
      'lists only the meanings they want to learn.\n' +
      '- A meaning without brackets that no one would misread, such as:\n' +
      '  - “plate”, since a dish is what most people think of first.\n' +
      '  - “train” for a noun, since its other sense is a verb.\n' +
      '  - “logic, sense”, since “logic” shows which sense is meant.\n' +
      (isVerb ? VERB_NON_FAULTS : '') +
      '- Spelling without niqqud, where the full and the defective spelling are both in use.',

    'Answer with your findings in the schema given, whose fields say what each holds.',
  ].join('\n\n');
}

export function checkPrompt(
  request: CheckRequest,
  homographs: readonly Homograph[],
): StructuredRequest<CheckAnswer> {
  const user = [
    noteText(request),
    ...(homographs.length === 0 ? [] : [homographLines(homographs)]),
  ].join('\n');
  return { system: systemPrompt(request.partOfSpeech), user, schema: answerSchema };
}
