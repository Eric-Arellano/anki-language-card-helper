---
name: plan-advance
description: Fold a landed precursor PR back into its plan file, so the plan reads fresh for what's left
argument-hint: "<plan-file-path> [merged-commit-sha]"
allowed-tools: Bash(git fetch *), Bash(git diff *), Bash(git show *), Bash(git merge-base *), Bash(git log *), Bash(git status), Bash(git rm *), Read, Edit, Write
---

`$ARGUMENTS` is `<plan-file-path> [merged-commit-sha]`.

This usually runs at the end of a long session, where re-reading the context on every turn costs more
than the work. Batch independent calls into one turn, and don't re-fetch what's already in context.

## Scope the diff

- **No sha, the common case**: the current branch against `origin/main`, committed or not. In one
  turn, `Read` the plan, and in one Bash call run `git fetch origin main`, `git status --short` and
  `git diff --stat $(git merge-base origin/main HEAD)`. The fetch matters because a stale merge-base
  makes landed work look unlanded. Don't use `...HEAD`, which drops what isn't committed. Say in the
  report whether the branch was clean.
- **A sha**: a precursor already squash-merged to `origin/main`. The diff is `git show <sha>`.

Then know the full diff, not just the stat, because a follow-up commit or an uncommitted edit is where
a rename or a reversed decision happened. Fetch only the files whose edits you no longer see in this
conversation. Leave out lockfiles, snapshots and binary files.

## Find the seam

The diff should implement the plan's first `## PR N` section. If it spans two sections, or covers only
part of one, say so before doing anything else; don't guess silently.

If the plan isn't in the shape `.claude/rules/plans.md` defines, fold it anyway, and say in the report
that `/plan-adopt` would have reshaped it.

## Rewrite, don't annotate

The plan should read as if freshly written for what remains, with no trace of a changelog:

1. **Delete the landed PR's section wholesale.** It is instructions for work that's done.
2. **Carry forward only what's load-bearing.** A decision, invariant or rationale that still
   constrains a *later* PR moves into `## Context` or `## Decisions`, in the plan's own voice. Let the
   rest go; it's in the PR's history.
3. **Reconcile every reference against what shipped, not what was planned.** Across `Context`,
   `Decisions` and each remaining PR, list the filenames, functions, types and API shapes named. Check
   them all against the current code with one `grep -n`, and read a whole file only when the grep can't
   settle a shape. Plans are often stale here, even after a small PR. Where the branch changed course,
   its last commit is what counts.
4. **Renumber what's left from PR 1**, with its cross-references.
5. **Keep the plan's density and prose style**, `*Rejected: …*` lines included. Don't flatten it into
   terse bullets.
6. **Update `## Verification`**: drop steps the landed PR's own tests now cover.

Make these changes in place, since writing the whole file back outputs every unchanged line. Delete
the section by its heading range, renumber in one scripted pass, and `Edit` only the prose that
changes. Write the whole file only when most of it changes.

## When that was the last PR

If no `## PR N` section is left, `git rm` the plan in this same PR. Don't archive it: a plan on `main`
always means unfinished work, and the merged PRs are the record.

If its follow-ups name work someone intends to do, say so and ask. The answer is usually still to
delete the plan, and to file those follow-ups where work is tracked.

## Report

Before writing, say which PR section was folded in, what moved into Context or Decisions and why it's
load-bearing, and each reference you changed because the code diverged (old → new). Then write the
file, and note the new PR numbering. Give each item one line where one will do, and don't restate the
plan.
