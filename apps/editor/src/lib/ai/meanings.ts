// Claude's suggestions for a word's meanings, a verb's each with the preposition it takes. Only the
// word, its part of speech, the human's meanings and the picked entry's definitions go in the
// request.
//
// Claude answers about every definition, since which ones to learn is the learner's choice. It says
// which of the human's lines and which definitions each meaning comes from, so the editor can
// improve each line in place.
// *Rejected: a Hebrew phrase under each meaning, because it never reaches the card and is noise on
// the hundredth one.*
// *Rejected: asking only for the prepositions of the human's lines, because the meanings worth
// adding are the ones a learner wouldn't think to write, like “to look after” for שמר.*

import type {
  DefinitionAsked,
  MeaningSuggestions,
  MeaningsRequest,
  SuggestedMeaning,
} from '@anki-hebrew/card/ai/requests.ts';
import { holdsEnglish, PREPOSITION_CHOICES } from '@anki-hebrew/card/meanings/line.ts';
import {
  askForStructured,
  type ClaudeMessages,
  type StructuredRequest,
} from '@anki-hebrew/claude/client.ts';
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import { z } from 'zod';
import { LEARNER_LEVEL } from './learner-level.ts';
import { MEANING_RULES, type MeaningRules } from './meaning-rules.ts';
import { isPlainLine } from './plain-text.ts';
import { REQUEST_SETTINGS } from './settings.ts';
import { verbMeaningLines } from './verb-prepositions.ts';

const meaningSchema = z.object({
  from: z.number().int().nullable(),
  definitions: z.array(z.number().int()),
  english: z.string(),
  separately: z.array(z.object({ definition: z.number().int(), english: z.string() })),
  rewording: z.string().optional(),
  // Optional, so that a reply without one still gives its meanings. `phrase` comes first, so that Claude
  // has it to judge.
  imageSearch: z.object({ phrase: z.string(), replacesEnglish: z.boolean() }).optional(),
});
const verbMeaningSchema = meaningSchema.extend({
  preposition: z.enum(PREPOSITION_CHOICES),
  note: z.string().nullable(),
});
const answerSchema = z.object({ meanings: z.array(meaningSchema) });
const verbAnswerSchema = z.object({ meanings: z.array(verbMeaningSchema) });

type AnswerMeaning = z.infer<typeof meaningSchema> & Partial<z.infer<typeof verbMeaningSchema>>;
type Answer = { meanings: AnswerMeaning[] };

function section(heading: string, lines: readonly string[]): string {
  return [heading, ...lines.map((line) => `- ${line}`)].join('\n');
}

function systemPrompt(rules: MeaningRules): string {
  return [
    [
      `You help someone learning Modern Hebrew write a flashcard for one ${rules.called}.`,
      rules.card,
      'You improve a list of meanings, and the learner then chooses which go on the card.',
      ...rules.help,
    ].join(' '),
    ...rules.background,
    section('The dictionary’s definitions:', [
      'Cover every definition, however rare, since the learner decides what to learn. Each ' +
        'one’s number goes in the `definitions` of at least one meaning. Skip only a definition ' +
        `marked as covered, which is there to tell you about the ${rules.called}.`,
      'List the meanings a beginner would meet in everyday speech first, most common first, then ' +
        'the uncommon ones.',
      'Start an uncommon meaning with a short label, such as “(formal)”, “(literary)”, ' +
        '“(slang)”, “(archaic)” or “(Biblical)”. Keep the dictionary’s label, or add one where it ' +
        `gives none. An everyday meaning has no label, so drop others, like ${rules.droppedLabels}.`,
      ...rules.definitions,
      'A definition that says the same as one of the learner’s lines still gets a meaning of its ' +
        'own, with a null `from`, even in the same words.',
    ]),
    section(`The learner’s lines${rules.lineFormat ?? ''}:`, [
      'Keep each of them, in order, before the dictionary’s, with its exact wording, and set ' +
        '`from` to its number.',
      'Suggest a `rewording` for a line that would make a poor flashcard: its English is wrong for ' +
        `the ${rules.called}, is longer than it needs to be, or doesn’t say which sense or how much ` +
        'of the English it means. The learner sees your wording beside theirs, and chooses. Keep to ' +
        'the sense they wrote, and leave any other sense to a meaning of its own. Most lines are ' +
        'fine, so suggest nothing for a mere matter of taste.',
      ...rules.lines,
    ]),
    ...rules.adding,
    // Brackets on a true synonym would do harm: `asidesTellApart` takes them for a difference, and the
    // card then doesn't name the other word.
    section('How much of the English the Hebrew covers:', [
      'The learner recalls the Hebrew from this English alone. So where everyday Hebrew uses a ' +
        'different word for part of what the English says, add a few words in parentheses that ' +
        `say which part this word is for: ${rules.splitEnglish}. Do so even where the ` +
        'dictionary’s English has none.',
      'Add none where the rest of the English already says it, as in “thin, slim”.',
      `Count only another word that a learner around ${LEARNER_LEVEL} knows, not a rare or ` +
        'literary one, nor one for another gender or number of the same thing.',
      'Where another everyday word fits the same sentences, as Hebrew’s two words for “why” do, ' +
        'add nothing, not even to set the word apart from a third one. The cards name such a ' +
        'synonym for the learner, but not on a meaning that has parentheses.',
      'Where an everyday word is casual, and there is a neutral word for the same thing, end the ' +
        'meaning in “(colloquial)”. This is the one label an everyday meaning has. A slang ' +
        'or other uncommon meaning still starts with its label.',
      'Most meanings need no parentheses. Never use them to explain the English or say it in other ' +
        'words, even where the dictionary does: “now”, not “now (at this time)”.',
    ]),
    // *Rejected: asking for a phrase only where one is needed, because Claude judges that better with the
    // phrase in front of it.*
    section('A picture for each meaning:', [
      'The learner also puts a picture of each meaning on the card, which they find with an image ' +
        'search. It searches for the first few words of the meaning, without its parentheses, ' +
        'unless you suggest something better.',
      'In `phrase`, write what to search for to find a picture that shows the meaning to someone ' +
        'who can’t read: what would be in the photo, in two to five plain English words, such as ' +
        '“person running for train” for “late”. For a thing that can be seen, that may be just ' +
        'its name.',
      'Set `replacesEnglish` to false only where the meaning’s own first words name something a ' +
        'camera can see, such as “horse” or “kitchen”, because searching for them already works. ' +
        'Set it to true for anything else, however simple the word is: nobody can take a photo of ' +
        '“late”, “idea” or “very”. Also set it to true where those words alone would mostly find ' +
        'pictures of something else, as “bat” does for the animal. When unsure, set it to true.',
    ]),
    section('For each meaning:', [
      '`from`: the number of the learner’s line it is about, or null.',
      '`definitions`: the numbers of the dictionary definitions it is drawn from, always an ' +
        'empty list when `from` has a number.',
      '`english`: for one of the learner’s lines, its exact wording. Otherwise, as the deck ' +
        `writes it: ${rules.english} No Hebrew.`,
      '`separately`: an empty list, unless the meaning combines definitions. Then, for each ' +
        'definition, its number and the short English it would have as a meaning of its own, worded ' +
        'to tell it from the others.',
      '`rewording`: only for one of the learner’s lines that needs it, the English you would give it, ' +
        'written as the deck writes it. Otherwise, leave it out.',
      '`imageSearch`: for every meaning, its `phrase` and `replacesEnglish`.',
      ...rules.answerFields,
    ]),
  ].join('\n\n');
}

function numberedLines(meanings: MeaningsRequest['meanings']): string {
  return meanings.map(({ english }, index) => `${index + 1}. ${english}`).join('\n');
}

function definitionLine(definition: DefinitionAsked, index: number): string {
  const line = `${index + 1}. ${definition.english}`;
  if (definition.isCovered) return `${line} — covered`;
  if (definition.preposition === undefined) return line;
  return `${line} — the learner chose ${definition.preposition}`;
}

export function meaningsPrompt({
  partOfSpeech,
  word,
  wordPointed,
  meanings,
  dictionaryDefinitions,
  dictionaryPrepositions,
}: MeaningsRequest): StructuredRequest<Answer> {
  const isVerb = partOfSpeech === 'verb';
  const rules = MEANING_RULES[partOfSpeech];
  const user = [
    `${rules.called.charAt(0).toUpperCase()}${rules.called.slice(1)}: ${word}`,
    ...(wordPointed.trim() === '' ? [] : [`With niqqud: ${wordPointed}`]),
    ...(dictionaryDefinitions.length === 0
      ? []
      : [`Dictionary definitions:\n${dictionaryDefinitions.map(definitionLine).join('\n')}`]),
    ...(dictionaryPrepositions.length === 0
      ? []
      : [
          'Prepositions the dictionary names for the verb, though not for which meaning: ' +
            dictionaryPrepositions.join(', '),
        ]),
    meanings.length === 0
      ? 'The learner has written no lines yet.'
      : `The learner’s lines:\n${isVerb ? verbMeaningLines(meanings) : numberedLines(meanings)}`,
  ].join('\n');
  return {
    system: systemPrompt(rules),
    user,
    schema: isVerb ? verbAnswerSchema : answerSchema,
  };
}

// Claude's 1-based number as an index among `count` items, or `undefined` where it names none.
function indexOf(number: number | null, count: number): number | undefined {
  return number !== null && number >= 1 && number <= count ? number - 1 : undefined;
}

function isEnglishLine(text: string): boolean {
  return isPlainLine(text) && !hasHebrewLetters(text);
}

function isSameMeaning(a: SuggestedMeaning, b: SuggestedMeaning): boolean {
  return (
    holdsEnglish(a, b.english) &&
    a.preposition === b.preposition &&
    a.fromRowIndex === b.fromRowIndex
  );
}

// Two meanings alike in both English and preposition would be one meaning listed twice. The first keeps its
// place, and is drawn from the definitions of both. One of the human's rows stays apart, since a
// definition that says the same has a line of its own.
function withoutRepeats(meanings: readonly SuggestedMeaning[]): SuggestedMeaning[] {
  return meanings.flatMap((meaning, index) => {
    if (meanings.slice(0, index).some((earlier) => isSameMeaning(earlier, meaning))) return [];
    const alike = meanings.slice(index).filter((later) => isSameMeaning(later, meaning));
    return [
      {
        ...meaning,
        fromDefinitionIndices: [
          ...new Set(alike.flatMap(({ fromDefinitionIndices }) => fromDefinitionIndices)),
        ],
      },
    ];
  });
}

// A short wording for each definition a meaning combines, where Claude gave a usable one.
function separateWordings(
  separately: AnswerMeaning['separately'],
  combined: readonly number[],
): NonNullable<SuggestedMeaning['separately']> {
  if (combined.length < 2) return [];
  return separately.flatMap(({ definition, english }) => {
    const definitionIndex = combined.find((index) => index === definition - 1);
    return definitionIndex === undefined || !isEnglishLine(english)
      ? []
      : [{ definitionIndex, english: english.trim() }];
  });
}

/**
 * What of `answer` passes the guards, with Claude's 1-based numbers turned into indices among the
 * request's rows and definitions. A meaning whose English fails is dropped, and so is one only from
 * definitions that are covered. A note, a rewording, an image search or a separate wording that fails is
 * left off. A meaning Claude gives both a row and a definition becomes one for each, since each has a
 * line.
 */
export function toMeaningSuggestions(
  answer: Answer,
  { meanings: rows, dictionaryDefinitions }: MeaningsRequest,
): MeaningSuggestions {
  const meanings = answer.meanings.flatMap(
    ({
      from,
      definitions,
      english,
      separately,
      rewording,
      imageSearch,
      preposition,
      note,
    }): SuggestedMeaning[] => {
      if (!isEnglishLine(english)) return [];
      const fromRowIndex = indexOf(from, rows.length);
      const fromDefinitionIndices = [...new Set(definitions)].flatMap((number) => {
        const index = indexOf(number, dictionaryDefinitions.length);
        return index === undefined || dictionaryDefinitions[index]?.isCovered ? [] : [index];
      });
      const meaning = {
        english: english.trim(),
        ...(preposition && { preposition }),
        ...(note != null && isPlainLine(note) ? { note: note.trim() } : {}),
        ...(imageSearch !== undefined &&
          isEnglishLine(imageSearch.phrase) && {
            imageSearch: { ...imageSearch, phrase: imageSearch.phrase.trim() },
          }),
      };
      const onRow =
        fromRowIndex === undefined
          ? []
          : [
              {
                ...meaning,
                fromRowIndex,
                fromDefinitionIndices: [],
                ...(rewording !== undefined &&
                  isEnglishLine(rewording) && { rewording: rewording.trim() }),
              },
            ];
      const isFromNone = fromDefinitionIndices.length === 0;
      if (isFromNone && (onRow.length > 0 || definitions.length > 0)) return onRow;
      const alone = separateWordings(separately, fromDefinitionIndices);
      return [
        ...onRow,
        { ...meaning, fromDefinitionIndices, ...(alone.length > 0 && { separately: alone }) },
      ];
    },
  );
  return { meanings: withoutRepeats(meanings) };
}

export async function suggestMeanings(
  request: MeaningsRequest,
  messages: ClaudeMessages,
): Promise<MeaningSuggestions> {
  const answer = await askForStructured(meaningsPrompt(request), messages, REQUEST_SETTINGS);
  return toMeaningSuggestions(answer, request);
}
