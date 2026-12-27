// `pnpm eval <check|meanings|suggest> [efforts] [runs]`: asks the real Claude, at each
// effort, about every case in that kind's `cases.ts`, and prints what it got wrong and what it
// cost. Every call is billed, so this runs only when the human asks: the check, three efforts and
// two runs cost about $3. Set EVAL_VERBOSE to print every answer, not just the wrong ones, and
// EVAL_ONLY to run only the cases whose name holds it.
//
// It calls the same functions as the editor, so it grades what the editor would show,
// guards included. Only the effort is swapped, on its way to the API.
//
// This file keeps its path, which `.claude/settings.json` matches to ask before a billed run.

import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import Anthropic from '@anthropic-ai/sdk';
import { checkNote } from '#lib/ai/check.ts';
import { suggestMeanings } from '#lib/ai/meanings.ts';
import { suggest } from '#lib/ai/suggest.ts';
import { CHECK_CASES } from './check/cases.ts';
import { gradeCheck } from './check/grade.ts';
import type { Graded } from './graded.ts';
import { MEANINGS_CASES } from './meanings/cases.ts';
import { gradeMeanings } from './meanings/grade.ts';
import { SUGGEST_CASES } from './suggest/cases.ts';
import { gradeSuggestions } from './suggest/grade.ts';

type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

// Claude Opus 5.5's price per token, for an estimate. Check it against Anthropic's pricing page.
const DOLLARS_PER_INPUT_TOKEN = 4 / 1e6;
const DOLLARS_PER_OUTPUT_TOKEN = 20 / 1e6;

type Usage = { dollars: number; seconds: number; thinkingTokens: number };

// The real client, with `effort` in place of the app's, and what each call cost.
function measuredClaude(effort: Effort): { messages: ClaudeMessages; usage: Usage[] } {
  const real = new Anthropic().beta.messages;
  const usage: Usage[] = [];
  return {
    usage,
    messages: {
      async create(params) {
        const started = performance.now();
        const message = await real.create({
          ...params,
          output_config: { ...params.output_config, effort },
        });
        const { input_tokens, output_tokens, output_tokens_details } = message.usage;
        usage.push({
          dollars:
            input_tokens * DOLLARS_PER_INPUT_TOKEN + output_tokens * DOLLARS_PER_OUTPUT_TOKEN,
          seconds: (performance.now() - started) / 1000,
          thinkingTokens: output_tokens_details?.thinking_tokens ?? 0,
        });
        return message;
      },
    },
  };
}

type Grader = (messages: ClaudeMessages) => Promise<Graded>;

function only<C>(cases: C[], name: (c: C) => string): C[] {
  const wanted = process.env.EVAL_ONLY;
  return wanted === undefined ? cases : cases.filter((c) => name(c).includes(wanted));
}

const GRADERS: Record<string, () => Grader[]> = {
  check: () =>
    only(CHECK_CASES, (c) => c.name).map(
      (c) => async (messages) => gradeCheck(c, await checkNote(c.request, c.homographs, messages)),
    ),
  meanings: () =>
    only(MEANINGS_CASES, (c) => c.name).map(
      (c) => async (messages) => gradeMeanings(c, await suggestMeanings(c.request, messages)),
    ),
  suggest: () =>
    only(SUGGEST_CASES, (c) => c.request.word).map(
      (c) => async (messages) =>
        gradeSuggestions(c, await suggest(c.request, c.homographs, messages)),
    ),
};

// A few calls at a time, so a run finishes in a minute without tripping the rate limit.
async function inPool<T>(jobs: (() => Promise<T>)[], size = 6): Promise<T[]> {
  const queue = jobs.map((job, index) => ({ job, index }));
  const results: T[] = new Array(jobs.length);
  async function work() {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      results[next.index] = await next.job();
    }
  }
  await Promise.all(Array.from({ length: size }, work));
  return results;
}

function repeated<C>(cases: C[], runs: number): C[] {
  return Array.from({ length: runs }, () => cases).flat();
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const [kind = '', effortList = 'low,medium,high', runsArg = '1'] = process.argv.slice(2);
const graders = GRADERS[kind]?.();
if (graders === undefined) {
  const kinds = Object.keys(GRADERS).join('|');
  console.error(`Usage: pnpm eval <${kinds}> [low,medium,high] [runs]`);
  process.exit(1);
}
if (!process.env.ANTHROPIC_API_KEY) {
  console.error('Set ANTHROPIC_API_KEY, in .env or your shell. The README says how.');
  process.exit(1);
}
const showAnswers = kind === 'suggest' || process.env.EVAL_VERBOSE !== undefined;

for (const effort of effortList.split(',') as Effort[]) {
  const { messages, usage } = measuredClaude(effort);
  const graded = await inPool(
    repeated(graders, Number(runsArg)).map((grade) => () => grade(messages)),
  );
  const right = graded.filter(({ problems }) => problems.length === 0).length;
  const summary = [
    `\n## ${effort}`,
    `$${average(usage.map((u) => u.dollars)).toFixed(4)} a call`,
    `${average(usage.map((u) => u.seconds)).toFixed(1)}s`,
    `${Math.round(average(usage.map((u) => u.thinkingTokens)))} thinking tokens`,
    `${right}/${graded.length} right`,
  ];
  console.log(summary.join(' · '));
  for (const { problems, lines } of graded) {
    for (const line of [...problems, ...(showAnswers ? lines : [])]) console.log(`  ${line}`);
  }
}
