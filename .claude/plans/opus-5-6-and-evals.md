# Get more from each eval of Claude Opus 5.6

## Context

The editor asks Claude Opus 5.6 for everything, at medium effort.

The evals say whether a prompt works, and `fill-in-with-claude.md`, `fit-examples-to-the-learner.md` and
`better-image-searches.md` all change prompts. But a run costs more than it needs to, and loses more than it should:

- `pnpm eval` tries three efforts unless told otherwise, and I would only ever ship one of them.
- One failed call ends the run, and every answer already paid for is lost.
- Answers are printed and not kept, so a fix to a grader means paying for them again.
- Nothing grades the examples. `suggest/grade.ts` only prints them.
- Nothing runs the steps in order, as a learner does.

### What was established

- **Opus 5.6 does the job as it is.** On 2026-12-31 I ran the meanings, examples and check prompts on 20 words from my
  deck, with Opus 5.6 at medium effort. All 60 calls gave an answer that fit its schema, and every example used its
  word. It cost $0.78. No fluent speaker has read the answers.
- **What a call cost in that trial**, on average:

  | Step | A verb | Another word |
  | --- | --- | --- |
  | Meanings | $0.023, 5 s | $0.014, 3 s |
  | Examples | $0.010, 3 s | $0.008, 3 s |
  | Check, finding nothing | $0.015, 1 s | $0.012, 1 s |

- **Most of the cost is the prompt, not the answer**, and the prompt is nearly the same for every word. For a word that
  isn't a verb, about 70% of the cost of all three steps is input.
- **Opus 5.6 can end an answer in a new way**, `stop_reason: "schema_enforcement_failed"`: the answer didn't fit the
  schema. It is billed, and `askForStructured` throws an `AiError` for it, as for a refusal or a cut-off answer.

## Decisions

- **Medium effort, and never low**, because Hebrew is too tricky. `settings.ts` says why not high.
- **The evals always use the app's own settings**, from `REQUEST_SETTINGS`. Whoever wants to try another effort changes
  it there, so what is graded is always what would ship.
- **The app doesn't cache its prompts, but the evals do.** An eval asks with one prompt dozens of times, and caching
  would about halve its cost, by my estimate. *Rejected: caching in the app too, because it saves nothing on a single
  word and about a cent on each word of a set, and the add-on's pass-through would have to allow a second shape of
  request.*

## PR 1: An eval run that keeps what it paid for

- `run.ts` loses its effort argument, and keeps its path, which `.claude/settings.json` matches.
- Each answer is written to a file as it arrives, in a folder that git ignores. `pnpm eval check --regrade` grades the
  last run's answers again and asks Claude nothing.
- A failed call counts as a problem of its case, and the run goes on. The summary gives the model that answered and any
  stop reason but `end_turn`.
- The system prompt is sent as a cached block. The first case for each prompt runs before the others, so that they find
  it in the cache. The summary gives the cost with caching and what the app would pay.
- `suggest/grade.ts` grades what a rule can state: every example uses the word, by `examplesWithoutWord`; every
  preposition of a verb's meanings is shown; and no two examples are alike. Whether they sound natural is still for me
  to read.
- `check/grade.ts` also grades the rewrite, for the cases with one right fix. Today it grades only which field was
  named.
- **`pnpm eval fill` runs the steps in order on about 20 words**, each step on what the last one gave. It prints each
  card, then has the check read it, and any finding is a problem. This is the trial above, kept. Its words come from the
  fixture dictionary, and כלב is one of them, because the check found a mistake in what Claude wrote for it.
- **One run of `fill` on 60 words then decides whether the button in `fill-in-with-claude.md` ends with a check.** That
  plan says how. The trial's 20 words were too few to tell. The run costs about $2.40, so **ask me first.** All
  60 are words outside the usual 20, which the fixture dictionary has enough of. Counting כלב, picked because Claude got
  it wrong, would skew the answer.
- The README says what a run of each costs. By the trial's prices, before caching: about $1 for `meanings`, $0.80 for
  `check`, $0.10 for `suggest` and $0.80 for `fill`.
- Tests: the graders' new rules, and a run with a failed call in it, through a fake `ClaudeMessages`. **Trying it for
  real costs money, so ask me first.** One case of each kind is enough.

## Verification

`pnpm lint && pnpm check && pnpm test`.
