// `pnpm hebrew-splits:ask-claude` makes `verdicts.json` from the answers already paid for, and says what the
// missing ones would cost. With `--pay`, it asks for those, and every answer is billed.
//
//   --pay        ask Claude for each answer that isn't saved
//   --limit 40   only a sample of the candidates, the same ones each time
//
// Two things keep it from paying twice. A candidate with a verdict isn't asked about again, in any clone,
// until its words or definitions change. And every answer is saved by its request, as the evals' are, in a
// folder that all worktrees share, so an answer outlives a branch that never lands.
//
// A change to a prompt leaves the verdicts as they are. To judge again with the new one, put back `[]` in
// `verdicts.json`. That also loses the verdicts corrected by hand, such as “call”, whose split lacked שיחה, so
// compare the two lists in git. An answer that was refused, cut off or unreadable gives no verdict, and is saved too,
// since it was billed and would likely come out the same.
//
// `--pay` keeps its name, which `.claude/settings.json` matches to ask before a billed run.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { AiError } from '@anki-hebrew/claude/client.ts';
import { DICTIONARY_PATHS } from '@anki-hebrew/dictionary/paths.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import Anthropic from '@anthropic-ai/sdk';
import type { Verdict } from '#lib/hebrew-splits/verdicts.ts';
import {
  type Answer,
  NotSavedError,
  requestHash,
  sharedDirectory,
  withSavedAnswers,
} from '../../evals/claude/answers.ts';
import { dollars } from '../../evals/claude/cost.ts';
import { collectBatches, hasPendingBatches, startBatch } from './batches.ts';
import { type Candidate, type CandidateWord, dictionaryWord } from './candidates.ts';
import { frequentSpellings } from './frequent-spellings.ts';
import { candidateHash, type Judgment, judge } from './judge.ts';
import { CANDIDATES, VERDICTS } from './paths.ts';
import { inSampleOrder, mergeVerdicts, withoutVerdict } from './verdict-list.ts';

type Request = Anthropic.Beta.MessageCreateParamsNonStreaming;

// What one cost in a sample of 40, until a saved answer says better.
const DOLLARS_PER_ANSWER = 0.002;
// About how many candidates are splits, which cost a second request.
const SPLIT_SHARE = 0.25;

const {
  values: { pay, limit },
} = parseArgs({
  options: { pay: { type: 'boolean', default: false }, limit: { type: 'string' } },
});
if (limit !== undefined && !/^[1-9]\d*$/.test(limit)) {
  console.error('Usage: pnpm hebrew-splits:ask-claude [--pay] [--limit 40]');
  process.exit(1);
}
if (pay && !process.env.ANTHROPIC_API_KEY) {
  console.error('Set ANTHROPIC_API_KEY, in .env or your shell. The README says how.');
  process.exit(1);
}
if (!existsSync(CANDIDATES)) {
  console.error('There are no candidates. Run `pnpm hebrew-splits:find-candidates` first.');
  process.exit(1);
}

const shared = sharedDirectory('hebrew-splits');
const folders = { answers: join(shared, 'answers'), pending: join(shared, 'pending-batches') };
const queryEntries = localIndex(DICTIONARY_PATHS);
const subtitleSpellings = new Set(frequentSpellings());

const candidates: Candidate[] = JSON.parse(readFileSync(CANDIDATES, 'utf8'));
const verdictsBefore: Verdict[] = JSON.parse(readFileSync(VERDICTS, 'utf8'));
const sample = inSampleOrder(candidates).slice(0, limit === undefined ? undefined : Number(limit));
const open = withoutVerdict(sample, verdictsBefore);

// Wiktionary lacks some everyday words, such as גול, so one that film subtitles use counts too.
async function findWord(word: string): Promise<CandidateWord | undefined> {
  const found = await dictionaryWord(word, queryEntries);
  return found ?? (subtitleSpellings.has(word) ? { word, entries: [] } : undefined);
}

type Outcome =
  | { kind: 'judged'; judgment: Judgment }
  | { kind: 'unusable'; english: string; problem: string }
  | { kind: 'missing' };

// Judges every open candidate as far as the saved answers go.
async function judgeBySavedAnswers() {
  const missing = new Map<string, Request>();
  const answers = new Map<string, Answer>();
  const claude = withSavedAnswers(
    {
      async create(request) {
        missing.set(requestHash(request), request);
        throw new NotSavedError();
      },
    },
    {
      directory: folders.answers,
      run: 0,
      onanswer: (answer) => answers.set(requestHash(answer.request), answer),
    },
  );
  const outcomes = await Promise.all(
    open.map(async (candidate): Promise<Outcome> => {
      try {
        const judgment = await judge(candidate, claude, findWord);
        return { kind: 'judged', judgment };
      } catch (error) {
        if (error instanceof NotSavedError) return { kind: 'missing' };
        if (!(error instanceof AiError)) throw error;
        return { kind: 'unusable', english: candidate.english, problem: error.message };
      }
    }),
  );
  return { outcomes, missing, answers };
}

let judged = await judgeBySavedAnswers();
const savedBefore = new Set(judged.answers.keys());

if (pay) {
  const { batches } = new Anthropic().beta.messages;
  await collectBatches(batches, folders);
  // Once each, so that a request that always fails doesn't keep this going.
  const asked = new Set<string>();
  while (true) {
    judged = await judgeBySavedAnswers();
    const toAsk = [...judged.missing].filter(([hash]) => !asked.has(hash));
    if (toAsk.length === 0) break;
    for (const [hash] of toAsk) asked.add(hash);

    // The first request with each prompt goes alone, since the rest can read the prompt from the cache
    // only once an answer to it has begun.
    const requests = toAsk.map(([, request]) => request);
    const firsts = requests.filter(
      ({ system }, index) => requests.findIndex((other) => other.system === system) === index,
    );
    const rest = requests.filter((request) => !firsts.includes(request));
    for (const group of [firsts, rest].filter(({ length }) => length > 0)) {
      await startBatch(group, batches, folders);
      await collectBatches(batches, folders);
    }
  }
}

const judgments = judged.outcomes.flatMap((outcome) =>
  outcome.kind === 'judged' ? [outcome.judgment] : [],
);
const verdicts = mergeVerdicts(
  candidates,
  verdictsBefore,
  judgments.map(({ verdict }) => verdict),
);
writeFileSync(VERDICTS, JSON.stringify(verdicts));
// One line for each that fits on one.
execFileSync('biome', ['format', '--write', VERDICTS], { stdio: 'pipe' });

const disputes = new Map(judgments.map(({ verdict, dispute }) => [verdict.english, dispute]));
const sampled = new Set(sample.map(candidateHash));
for (const verdict of verdicts.filter(({ askedAbout }) => sampled.has(askedAbout))) {
  const words =
    verdict.verdict === 'split'
      ? verdict.words.map(({ word, part }) => `${word} (${part})`)
      : (candidates.find(({ english }) => english === verdict.english)?.words ?? []).map(
          ({ word }) => word,
        );
  const dispute = disputes.get(verdict.english);
  console.log(
    `${verdict.verdict.padEnd(8)}  ${verdict.english}: ${words.join(', ')}` +
      `${dispute === undefined ? '' : `\n          disputed: ${dispute}`}`,
  );
}
for (const outcome of judged.outcomes) {
  if (outcome.kind === 'unusable') console.log(`unusable  ${outcome.english}: ${outcome.problem}`);
}

const answers = [...judged.answers];
const paid = answers.map(([, { message }]) => dollars(message.usage).paid);
const totalPaid = paid.reduce((total, each) => total + each, 0);
if (answers.length > 0) {
  const asked = answers.filter(([hash]) => !savedBefore.has(hash)).length;
  const cached = answers.filter(
    ([, { message }]) => (message.usage.cache_read_input_tokens ?? 0) > 0,
  ).length;
  console.log(
    `\n${answers.length} answers, ${asked} of them new, cost $${totalPaid.toFixed(2)} in all. ` +
      `${cached} read the prompt from the cache.`,
  );
}
if (judged.missing.size > 0) {
  const perAnswer = answers.length > 0 ? totalPaid / answers.length : DOLLARS_PER_ANSWER;
  const most = judged.missing.size * (1 + SPLIT_SHARE) * perAnswer;
  const pending = hasPendingBatches(folders)
    ? ' A batch is under way, whose answers are already paid for.'
    : '';
  console.log(
    `${judged.missing.size} candidates need an answer that isn't saved. ` +
      `Add --pay to ask, for about $${most.toFixed(2)}.${pending}`,
  );
}
