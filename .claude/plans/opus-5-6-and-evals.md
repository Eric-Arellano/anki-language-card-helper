# Move to Claude Opus 5.6, and get more from each eval

## Context

The editor asks Claude Opus 5.5 for everything. Opus 5.6 is out at the same price, so moving to it is a small change
with no cost.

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
  schema. It is billed, and asking again can work. Our SDK, 1.12.0, doesn't know it, and 1.25.0 does.
- **Opus 5.6 needs Anthropic to keep requests for up to 30 days**, which is already what it does for an ordinary
  account. Only an organization with a zero data retention agreement would be refused.

## Decisions

- **Opus 5.6 everywhere, with no comparison to 5.5.** *Rejected: an eval of both, because it costs money and wouldn't
  change the decision.*
- **Medium effort, and never low**, because Hebrew is too tricky. `settings.ts` says why not high.
- **The evals always use the app's own settings**, from `REQUEST_SETTINGS`. Whoever wants to try another effort changes
  it there, so what is graded is always what would ship.
- **The app doesn't cache its prompts, but the evals do.** An eval asks with one prompt dozens of times, and caching
  would about halve its cost, by my estimate. *Rejected: caching in the app too, because it saves nothing on a single
  word and about a cent on each word of a set, and the add-on's pass-through would have to allow a second shape of
  request.*

## PR 1: Use Claude Opus 5.6

- The model in `settings.ts`, in `claude_pass_through.py` and in `tests/contract/claude-pass-through.json`, whose
  refused cases gain Opus 5.5. The recorded replies in `tests/fixtures/claude/` stay as they are.
- `@anthropic-ai/sdk` goes to 1.25.0 or later. Read its changelog, since it is 13 minor versions.
- `askForStructured` handles `schema_enforcement_failed` before it reads the answer, and says that Claude's answer was
  unusable and to try again. *Rejected: asking again by itself, because the learner would pay twice for one click.*
- `claude-cost.ts` cites the trial above in place of its older measurements, and loses its **Open:**. The prices on the
  buttons stay as they are. The check costs more than in the trial when it finds something: about $0.017.
- Tests: one for the new stop reason, beside those for a refusal and a cut-off answer.

## PR 2: An eval run that keeps what it paid for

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
  card, then has the check read it, and any finding is a problem. This is the trial above, kept:
  `fill-in-with-claude.md` leaves the check out of its button because the check found nothing, and this says when that
  stops being true. Its words come from the fixture dictionary.
- The README says what a run of each costs. By the trial's prices, before caching: about $1 for `meanings`, $0.80 for
  `check`, $0.10 for `suggest` and $0.80 for `fill`.
- Tests: the graders' new rules, and a run with a failed call in it, through a fake `ClaudeMessages`. **Trying it for
  real costs money, so ask me first.** One case of each kind is enough.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`. PR 1 changes the add-on, so also `pnpm build`, then
  `just lint && just check && just test`.
- After PR 1, with my key and asking first, click each of Claude's buttons once on one word in `just sandbox-anki`. It
  costs about $0.05, and proves that the add-on lets the new model through.
