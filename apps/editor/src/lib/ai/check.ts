// Claude's review of a whole note before it's saved. It advises, and never changes a field: each
// finding names a field, and the human applies any rewrite by hand. Only the note's text goes in
// the request, never its images or audio.

import { ankiFieldHtmlToText, splitAtLineBreaks } from '@anki-hebrew/anki/html.ts';
import {
  FIELDS,
  type FieldKey,
  type FieldValues,
  type PartOfSpeech,
} from '@anki-hebrew/anki/note-type.ts';
import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import { examplesFromHtml, isBlankExample } from '@anki-hebrew/card/examples.ts';
import { meaningsFromHtml } from '@anki-hebrew/card/meanings/html.ts';
import {
  askForStructured,
  type ClaudeMessages,
  type StructuredRequest,
} from '@anki-hebrew/claude/client.ts';
import { hasNiqqud, isSamePointedText } from '@anki-hebrew/hebrew/normalize.ts';
import { z } from 'zod';
import { FIELD_HELP, GROUP_HELP, guidanceText } from '#lib/field-help.ts';
import { homographLines } from './homographs.ts';
import { REQUEST_SETTINGS } from './settings.ts';
import { PREPOSITION_RULES, verbMeaningLines } from './verb-prepositions.ts';

// The note's fields as Anki will hold them, as HTML. Claude is sent only their text.
export type CheckRequest = { partOfSpeech: PartOfSpeech; fields: FieldValues };

// `rewrite` is plain text, which the human applies by hand.
export type Finding = { field: FieldKey; problem: string; rewrite?: string };

export type NoteCheck = { findings: Finding[] };

// What Claude reads, in the order a card shows them. `Answer` stays out, since it is
// `Answer pointed` without niqqud, for the card to check a typed answer.
const SENT_FIELDS = [
  'word',
  'wordPointed',
  'answerPointed',
  'meanings',
  'gender',
  'binyan',
  'root',
  'forms',
  'writingHint',
  'readingHint',
  'variant1Prompt',
  'variant1Answer',
  'variant2Prompt',
  'variant2Answer',
  'examples',
  'comments',
] as const satisfies readonly FieldKey[];

// What a finding may name: the fields the human or Claude wrote, and the two a contradiction in the
// examples can call into question. The rest come from Wiktionary and are only context.
// `Meanings` may hold Wiktionary's definitions or Claude's wording, but the human chose each one.
const JUDGED_FIELDS = [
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

type JudgedField = (typeof JUDGED_FIELDS)[number];

// Claude names a field as the note shows it, by its Anki name.
const JUDGED_NAMES = JUDGED_FIELDS.map((key) => FIELDS[key].name) as [string, ...string[]];
const KEY_BY_NAME = new Map<string, JudgedField>(
  JUDGED_FIELDS.map((key) => [FIELDS[key].name, key]),
);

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

type Answer = z.infer<typeof answerSchema>;

const GENDER_NAMES: Record<string, string> = { m: 'masculine', f: 'feminine', mf: 'both' };

// A verb's meanings as every prompt shows them, since the card's pill would otherwise run into the
// English as `to look after עַל`.
function fieldText(key: FieldKey, html: string, partOfSpeech: PartOfSpeech): string {
  if (key === 'meanings' && partOfSpeech === 'verb') {
    return verbMeaningLines(meaningsFromHtml(html));
  }
  return splitAtLineBreaks(html)
    .map(ankiFieldHtmlToText)
    .filter((line) => line !== '')
    .join('\n');
}

/** Each sent field's text as Claude reads it, a line per line, leaving out the blank ones. */
export function fieldTexts({
  partOfSpeech,
  fields,
}: CheckRequest): Partial<Record<FieldKey, string>> {
  return Object.fromEntries(
    SENT_FIELDS.flatMap((key) => {
      const text = fieldText(key, fields[key] ?? '', partOfSpeech);
      return text === '' ? [] : [[key, text]];
    }),
  );
}

// An example a pair of labelled lines, so which text is the Hebrew and which its English never
// rests on reading a dash in a line that switches direction.
function examplesBlock(html: string): string {
  const lines = examplesFromHtml(html)
    .filter((example) => !isBlankExample(example))
    .flatMap(({ hebrew, english }) => [
      `  - Hebrew: ${hebrew}`,
      ...(english === '' ? [] : [`    English: ${english}`]),
    ]);
  return [`${FIELDS.examples.name}:`, ...lines].join('\n');
}

function fieldBlock(key: FieldKey, text: string): string {
  const value = key === 'gender' ? `${text} (${GENDER_NAMES[text] ?? text})` : text;
  return value.includes('\n')
    ? `${FIELDS[key].name}:\n${value
        .split('\n')
        .map((line) => `  ${line}`)
        .join('\n')}`
    : `${FIELDS[key].name}: ${value}`;
}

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
      'the Examples, Writing hint or Reading hint:\n' +
      `- Writing hint: ${guidanceText(FIELD_HELP.writingHint[partOfSpeech])}\n` +
      `- Reading hint: ${guidanceText(FIELD_HELP.readingHint[partOfSpeech])}\n` +
      `- Variants: ${GROUP_HELP['Unusual variants']}\n` +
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
  { partOfSpeech, fields }: CheckRequest,
  homographs: readonly Homograph[],
): StructuredRequest<Answer> {
  const texts = fieldTexts({ partOfSpeech, fields });
  const user = [
    `Part of speech: ${partOfSpeech}`,
    ...SENT_FIELDS.flatMap((key) => {
      const text = texts[key];
      if (text === undefined) return [];
      return [key === 'examples' ? examplesBlock(fields.examples ?? '') : fieldBlock(key, text)];
    }),
    ...(homographs.length === 0 ? [] : [homographLines(homographs)]),
  ].join('\n');
  return { system: systemPrompt(partOfSpeech), user, schema: answerSchema };
}

// Plain text, since the review shows it as it is.
function isOneLineWithoutTags(text: string): boolean {
  return text.trim() !== '' && !/[<>\r\n]/.test(text);
}

// Compared after NFC, with runs of space as one and any dash between spaces as an em dash, so an
// example's rewrite compares with its line as `fieldTexts` gives it.
function comparable(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/ [-–—] /g, ' — ')
    .trim();
}

// A rewrite that leaves its text as it is fixes nothing, so its problem is a false alarm. An
// example's rewrite is one whole example, so repeating any line is a no-op. Any other field's
// rewrite may keep one line and drop the rest, like `book` for `book` and `barber`, so only a
// rewrite of the whole field is.
function repeatsField(field: JudgedField, rewrite: string, text: string): boolean {
  const lines = field === 'examples' ? text.split('\n') : [text];
  return lines.some((line) => isSamePointedText(comparable(line), comparable(rewrite)));
}

/**
 * The findings in `answer` that name a field the note holds text in. A rewrite that isn't a plain
 * line, or carries niqqud, which a model can't be trusted to point, is dropped from its finding.
 */
export function toNoteCheck(answer: Answer, request: CheckRequest): NoteCheck {
  const texts = fieldTexts(request);
  const findings = answer.findings.flatMap(({ field: name, problem, rewrite }): Finding[] => {
    const field = KEY_BY_NAME.get(name);
    const text = field === undefined ? undefined : texts[field];
    if (field === undefined || text === undefined || !isOneLineWithoutTags(problem)) return [];
    if (rewrite != null && repeatsField(field, rewrite, text)) return [];
    const keepsRewrite = rewrite != null && isOneLineWithoutTags(rewrite) && !hasNiqqud(rewrite);
    return [
      { field, problem: problem.trim(), ...(keepsRewrite ? { rewrite: rewrite.trim() } : {}) },
    ];
  });
  return { findings };
}

export async function checkNote(
  request: CheckRequest,
  homographs: readonly Homograph[],
  messages: ClaudeMessages,
): Promise<NoteCheck> {
  return toNoteCheck(
    await askForStructured(checkPrompt(request, homographs), messages, REQUEST_SETTINGS),
    request,
  );
}
