---
paths:
  - ".claude/plans/**"
---

# Plans

A plan in `.claude/plans/` holds the design of one multi-step feature in flight, the decisions
behind it, and the PRs it breaks into.

**Plans are deleted, not archived.** `/plan-advance` folds each landed PR back into its plan, and
the PR that lands the last one removes the file, so a plan here is always unfinished work.
`/plan-adopt` brings a plan mode plan in from `~/.claude/plans`, under a name that will route
correctly: agents pick a plan by its filename alone.

**One shape, which `/plan-advance` edits by heading:** `# Title`, `## Context`, `## Decisions`,
then a top-level `## PR N: <title>` for each PR in landing order, each able to land alone, then
`## Verification`. Anything else, such as steps for me to do or follow-ups, gets its own `##`
section after the PRs. A PR that lists tests says which rule each one is for, and which existing tests it
replaces, as `.claude/rules/tests.md` § Which test owns a rule decides. One feature per file: a
plan that would hold several becomes several plans. Name another plan's PR by its title, never its
number, since `/plan-advance` renumbers what's left.
