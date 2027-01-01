// What Claude is asked about a candidate, and the verdict its answers give. A split needs two: the second
// request isn't told the first one's reasons, and whatever it disputes is recorded as neither.
// *Rejected: several candidates in a request, which would be cheaper, because Claude does better with one
// thing to think about.*

import { createHash } from 'node:crypto';
import {
  askForStructured,
  type ClaudeMessages,
  type RequestSettings,
  type StructuredRequest,
} from '@anki-hebrew/claude/client.ts';
import { hasHebrewLetters } from '@anki-hebrew/hebrew/letters.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { z } from 'zod';
import { LEARNER_LEVEL } from '#lib/ai/learner-level.ts';
import { isPlainLine, isUnpointedHebrew } from '#lib/ai/plain-text.ts';
import { REQUEST_SETTINGS } from '#lib/ai/settings.ts';
import {
  areToldApart,
  meaningOf,
  type SplitWord,
  type Verdict,
} from '#lib/hebrew-splits/verdicts.ts';
import type { Candidate, CandidateWord } from './candidates.ts';

// A batch refuses `fallbacks`, so a refused request stays refused.
const { betas: _, fallbacks: __, ...settings } = REQUEST_SETTINGS;
const SETTINGS: RequestSettings = settings;

const splitSchema = z.object({
  verdict: z.enum(['split', 'synonyms', 'neither']),
  words: z.array(z.object({ word: z.string(), part: z.string() })),
});
type SplitAnswer = z.infer<typeof splitSchema>;

const reviewSchema = z.object({ problem: z.string().nullable() });

const BACKGROUND =
  'You help make a list for people learning Modern Hebrew, of English that everyday Hebrew splits ' +
  'between words. “To know” is one: לדעת is to know a fact, and להכיר is to know a person. A beginner ' +
  'doesn’t know that there are two words, so the list tells them, when they add one of the words to ' +
  `their flashcards. They are around level ${LEARNER_LEVEL}.`;

const SPLIT_SYSTEM = `${BACKGROUND}

You get one English meaning, and one or more Hebrew words whose Wiktionary definitions give it. Wiktionary lists rare, old and far-fetched senses beside everyday ones, so judge by how Israelis speak today. Answer with a \`verdict\`:

- “split”: everyday Hebrew uses different words for different parts of what the English says. Someone who uses the wrong one makes a mistake, or says something else.
- “synonyms”: two or more of the words are everyday Hebrew for the English and fit the same sentences, as למה and מדוע do for “why”. They may differ in how formal or how common they are.
- “neither”: anything else. That includes:
  - Only one of the words is how people say it today.
  - The English has unrelated senses, as “right” does for a direction and for a correct answer, or “bank” for money and of a river. An English speaker already knows that those are two things. One idea that English stretches to several uses isn’t that, and can be a split: “free” is חופשי at liberty and חינם at no cost, and a beginner would expect one word.
  - The words differ only in gender, number, or part of speech.
  - One word is only narrower or stronger than the other, and English has a better word of its own for it.

When in doubt between a split and another verdict, don’t answer “split”. A learner trusts the list, and a missing entry does them no harm.

For a split, give \`words\`:

- One word for each part, the one people say most. For each part, think first of what Israelis say, and only then look for it among the words you were given. Leave out any word that isn’t everyday Hebrew, and any that fits the same part as another.
- \`word\`: the Hebrew without niqqud, spelled as it was given to you, and a verb as its infinitive. Add a word that you weren’t given when it is the everyday word for a part, as לבקש is for “to ask (for a favor)” beside לשאול.
- \`part\`: a few plain English words that say which part the word is for. They go in parentheses after the English, as in “to know (a fact)” and “to know (a person)”. They go on a small flashcard, so use two to six words: name one or two typical things, not a list or an example sentence. Name only what people use this word for, and nothing for which they would as often say another word, even one you leave out. Say what it is used with or when, not another translation or how formal it is. For a grammar word, say where it goes, such as “in a question”, or give a short example, such as “like the book which I read”. Use no grammar terms. No Hebrew, no parentheses and no quotation marks.

For another verdict, \`words\` is an empty list.`;

const REVIEW_SYSTEM = `${BACKGROUND}

You check one entry of that list before learners see it. You get the English, each Hebrew word with the part of the English that the entry says it is for, and Wiktionary’s definitions of those words and of others that the entry leaves out. Wiktionary lists rare and old senses too, so judge by how Israelis speak today.

The entry is right when all of these hold:

- Each word is everyday Hebrew, and is what people normally say for everything that its part names. If they would more often say another word for any of it, the entry is wrong, whether that word is one that the entry leaves out or one that you think of yourself.
- None of the entry’s words fits another’s part as well. Two that fit the same sentences are synonyms.
- The English in parentheses would lead a beginner to the right word, and never to the wrong one.

Don’t object to a matter of taste, to a part that could be worded a little better, or to a use of the English that no part mentions. Nor to a word that the entry leaves out and that is only as good as the one it gives, since the entry is still true. Whether a learner needs the entry was already decided, so judge only whether it is correct.

Answer with \`problem\`: null if the entry is right, or one short English sentence on what is wrong. When you aren’t sure that it is right, say what you doubt.`;

function wordLines({ word, entries }: CandidateWord): string {
  if (entries.length === 0) return `${word}\n- not in Wiktionary`;
  return [
    word,
    ...entries.flatMap(({ pointed, partOfSpeech, definitions }) =>
      definitions.map((definition) => `- ${pointed ?? word} (${partOfSpeech}): ${definition}`),
    ),
  ].join('\n');
}

export function splitPrompt({ english, words }: Candidate): StructuredRequest<SplitAnswer> {
  return {
    system: SPLIT_SYSTEM,
    user: [`English: “${english}”`, ...words.map(wordLines)].join('\n\n'),
    schema: splitSchema,
  };
}

type FoundWord = SplitWord & { found: CandidateWord };

function reviewPrompt(
  { english, words: given }: Candidate,
  words: readonly FoundWord[],
): StructuredRequest<z.infer<typeof reviewSchema>> {
  const leftOut = given.filter((each) => !words.some(({ found }) => found === each));
  return {
    system: REVIEW_SYSTEM,
    user: [
      `English: “${english}”`,
      words.map((each) => `${each.word}: “${meaningOf(english, each)}”`).join('\n'),
      'Wiktionary’s definitions:',
      ...words.map(({ found }) => wordLines(found)),
      ...(leftOut.length === 0
        ? []
        : ['Words that the entry leaves out:', ...leftOut.map(wordLines)]),
    ].join('\n\n'),
    schema: reviewSchema,
  };
}

/** Identifies what Claude is asked about, so that only a new or changed candidate is asked about again. */
export function candidateHash(candidate: Candidate): string {
  return createHash('sha256').update(JSON.stringify(candidate)).digest('hex').slice(0, 16);
}

export type FindWord = (word: string) => Promise<CandidateWord | undefined>;

// Those of Claude's words that `findWord` knows, each once, with a part that fits in brackets.
async function usableWords(
  answer: SplitAnswer,
  candidate: Candidate,
  findWord: FindWord,
): Promise<FoundWord[]> {
  const found = await Promise.all(
    answer.words.map(async ({ word, part }): Promise<FoundWord[]> => {
      if (!isUnpointedHebrew(word) || !isPlainLine(part)) return [];
      if (hasHebrewLetters(part) || /[()[\]]/.test(part)) return [];
      const key = toLookupKey(word);
      const known =
        candidate.words.find((given) => toLookupKey(given.word) === key) ??
        (await findWord(word.trim()));
      return known === undefined ? [] : [{ word: known.word, part: part.trim(), found: known }];
    }),
  );
  return found
    .flat()
    .filter(({ word }, index, all) => all.findIndex((other) => other.word === word) === index);
}

/** `dispute` is why the second request rejected a split. */
export type Judgment = { verdict: Verdict; dispute?: string };

export async function judge(
  candidate: Candidate,
  messages: ClaudeMessages,
  findWord: FindWord,
): Promise<Judgment> {
  const { english } = candidate;
  const asked = { english, askedAbout: candidateHash(candidate) };
  const answer = await askForStructured(splitPrompt(candidate), messages, SETTINGS);
  if (answer.verdict !== 'split') return { verdict: { ...asked, verdict: answer.verdict } };

  const words = await usableWords(answer, candidate, findWord);
  if (words.length < 2 || !areToldApart(english, words)) {
    return { verdict: { ...asked, verdict: 'neither' } };
  }
  const { problem } = await askForStructured(reviewPrompt(candidate, words), messages, SETTINGS);
  if (problem !== null) {
    return { verdict: { ...asked, verdict: 'neither' }, dispute: problem };
  }
  return {
    verdict: { ...asked, verdict: 'split', words: words.map(({ word, part }) => ({ word, part })) },
  };
}
