// `pnpm eval <kind>` grades what Claude answered about every case of that kind, by the answers saved in
// `answers.ts`. It asks Claude nothing, and says how many answers are missing and about what they would
// cost. With `--pay`, it asks for those, and every call is billed.
//
//   --pay          ask Claude for each answer that isn't saved
//   --runs 3       grade three answers to each case, since Claude doesn't always answer the same
//   --only kelev   only the cases whose name holds it
//   --verbose      print every answer, not just what is wrong
//
// It calls the same functions as the editor, with the same settings, so it grades what the editor would
// show, guards included. To try another effort, change `settings.ts`.
//
// `--pay` keeps its name, which `.claude/settings.json` matches to ask before a billed run.

import { parseArgs } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';
import { checkNote } from '#lib/ai/check.ts';
import { writeExamples } from '#lib/ai/examples.ts';
import { suggestMeanings } from '#lib/ai/meanings.ts';
import { type Answer, sharedDirectory, withSavedAnswers } from './answers.ts';
import { CHECK_CASES } from './check/cases.ts';
import { gradeCheck } from './check/grade.ts';
import { dollars } from './cost.ts';
import { EXAMPLES_CASES } from './examples/cases.ts';
import { gradeExamples } from './examples/grade.ts';
import { fillCases } from './fill/cases.ts';
import { MORE_WORDS, USUAL_WORDS } from './fill/words.ts';
import { type EvalCase, gradeCase } from './graded.ts';
import { MEANINGS_CASES } from './meanings/cases.ts';
import { gradeMeanings } from './meanings/grade.ts';
import { withPromptCache } from './prompt-cache.ts';

// `dollarsPerCall` is about what the app would pay, which is more than an eval does.
type Kind = {
  callsPerCase: number;
  dollarsPerCall: number;
  isForReading?: true;
  cases: () => EvalCase[] | Promise<EvalCase[]>;
};

const KINDS: Record<string, Kind> = {
  check: {
    callsPerCase: 1,
    dollarsPerCall: 0.014,
    cases: () =>
      CHECK_CASES.map((c) => ({
        name: c.name,
        grade: async (claude) => gradeCheck(c, await checkNote(c.request, c.homographs, claude)),
      })),
  },
  meanings: {
    callsPerCase: 1,
    dollarsPerCall: 0.02,
    cases: () =>
      MEANINGS_CASES.map((c) => ({
        name: c.name,
        grade: async (claude) => gradeMeanings(c, await suggestMeanings(c.request, claude)),
      })),
  },
  examples: {
    callsPerCase: 1,
    dollarsPerCall: 0.01,
    isForReading: true,
    cases: () =>
      EXAMPLES_CASES.map((c) => ({
        name: c.name,
        grade: async (claude) => gradeExamples(c, await writeExamples(c.request, claude)),
      })),
  },
  fill: {
    callsPerCase: 3,
    dollarsPerCall: 0.0135,
    isForReading: true,
    cases: () => fillCases(USUAL_WORDS),
  },
  // Apart from `fill`, since it costs three times as much.
  'fill-more': {
    callsPerCase: 3,
    dollarsPerCall: 0.0135,
    isForReading: true,
    cases: () => fillCases(MORE_WORDS),
  },
};

// A few calls at a time, so that a run takes about a minute without tripping the rate limit.
async function inPool<T>(jobs: (() => Promise<T>)[], size = 12): Promise<T[]> {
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

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

const {
  positionals: [kindName = ''],
  values: { pay, runs, only, verbose },
} = parseArgs({
  allowPositionals: true,
  options: {
    pay: { type: 'boolean', default: false },
    runs: { type: 'string', default: '1' },
    only: { type: 'string', default: '' },
    verbose: { type: 'boolean', default: false },
  },
});
const kind = KINDS[kindName];
if (kind === undefined || !/^[1-9]\d*$/.test(runs)) {
  const kinds = Object.keys(KINDS).join('|');
  console.error(`Usage: pnpm eval <${kinds}> [--pay] [--runs 1] [--only <name>] [--verbose]`);
  process.exit(1);
}
if (pay && !process.env.ANTHROPIC_API_KEY) {
  console.error('Set ANTHROPIC_API_KEY, in .env or your shell. The README says how.');
  process.exit(1);
}

const claude = pay ? withPromptCache(new Anthropic().beta.messages) : undefined;
const directory = sharedDirectory('claude-eval-answers');
const answers: (Answer & { isNew: boolean })[] = [];
const cases = (await kind.cases()).filter(({ name }) => name.includes(only));
const results = await inPool(
  Array.from({ length: Number(runs) }, (_, run) =>
    cases.map((each) => () => {
      const saved = withSavedAnswers(claude, {
        directory,
        run,
        onanswer: (answer, isNew) => answers.push({ ...answer, isNew }),
      });
      return gradeCase(each, saved);
    }),
  ).flat(),
);

const graded = results.filter((result) => result !== undefined);
for (const { problems, lines } of graded) {
  for (const line of [...problems, ...(kind.isForReading || verbose ? lines : [])])
    console.log(line);
}

const right = graded.filter(({ problems }) => problems.length === 0).length;
console.log(graded.length === 0 ? 'Nothing to grade' : `\n${right} of ${graded.length} right`);
if (answers.length > 0) {
  const asked = answers.filter(({ isNew }) => isNew);
  const paid = sum(asked.map(({ message }) => dollars(message.usage).paid));
  const inApp = sum(answers.map(({ message }) => dollars(message.usage).inApp));
  const seconds = sum(answers.map(({ seconds = 0 }) => seconds));
  const models = [...new Set(answers.map(({ message }) => message.model))];
  const stops = answers.flatMap(({ message: { stop_reason } }) =>
    stop_reason === 'end_turn' ? [] : [stop_reason],
  );
  console.log(
    `${answers.length} answers by ${models.join(' and ')}: ${asked.length} new, for $${paid.toFixed(2)}, ` +
      `and the rest saved before`,
  );
  console.log(
    `In the app, a call costs $${(inApp / answers.length).toFixed(4)} and takes ` +
      `${(seconds / answers.length).toFixed(1)}s`,
  );
  if (stops.length > 0) console.log(`Stopped early: ${stops.join(', ')}`);
}
const missing = results.length - graded.length;
if (missing > 0) {
  const calls = results.length * kind.callsPerCase - answers.length;
  const most = (calls * kind.dollarsPerCall).toFixed(2);
  console.log(
    `${missing} more need an answer that isn't saved. Add --pay to ask, for at most about $${most}.`,
  );
}
