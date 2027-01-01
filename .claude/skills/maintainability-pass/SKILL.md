---
name: maintainability-pass
description: Survey the code for what makes it hard to change, and open a PR with a plan to clean it up
argument-hint: "[focus area, git ref, or anything to weigh; defaults to what changed since the last pass]"
disable-model-invocation: true
allowed-tools: Bash(git fetch *), Bash(git log *), Bash(git diff *), Bash(git show *), Bash(git status *), Bash(git ls-files *), Bash(git grep *), Bash(wc *), Bash(gh pr list *), Read, Write, Edit
---

I run this after a stretch of features, before the next ones. The aim is code that is easy to understand
and change, with what the app does left as it is.

My focus, if I gave one: $ARGUMENTS

## Scope

Work from the latest `origin/main`, on a new branch. If the worktree has uncommitted changes, ask first.

- **A focus** may be an area, such as “the add-on”, a git ref to start from, or a concern, such as “names”.
  Survey that, whenever it last changed.
- **No focus** → what changed since the last pass, and the code it touches. A pass starts when its plan
  lands, so find the newest of:

  ```sh
  git log origin/main --diff-filter=A --format='%h %as %s' --name-only -- '.claude/plans/*maintainability*' '.claude/plans/clean-up-code.md'
  git log origin/main -i --grep='^Maintainability pass' --format='%h %as %s'
  ```

  A pass on one area is the last pass for that area only. Leave out the pass's own PRs when you judge what
  is new.

If a past pass still has PRs to do, tell me, and ask whether to add to its plan or start another.

Then read the other plans in `.claude/plans/`, since they say where the code is heading, and list the open
PRs, which may already be changing it.

## Size it up, then choose how to read

Before you read any source, count the lines in scope, and find the files that changed most often and
the ones that grew most. Tell me the scope and how you will read it, in a few lines, and go on.

- **Up to about 8,000 lines of source**: read it yourself.
- **More than that**: use one read-only subagent per area, such as the packages, the editor and the add-on.
  Give each the list below, its files, and the plans that touch them. Ask for findings with a file and line,
  not summaries. Look for what crosses areas yourself.

Either way, write each finding to a file in your scratchpad as you go. Past surveys ran out of context and
planned from a summary.

## What to look for

- **Names** that mislead, or two names for one thing.
- **File organization**: files that hold several subjects, and folders that no longer match what's in them. Split
  by subject, not by length. If a file grew back after an earlier pass split it, find out why, and plan a
  rule in `.claude/rules/` that says where new code goes.
- **Data modeling**: types that allow a state that makes no sense, and one fact kept in two places.
- **DRY**: a rule or an idea written more than once, not only copied lines. Leave copies that read better apart.
- **The structure of tests**: large test files, repeated helpers and fixtures. Leave duplicate rules, weak
  assertions and missing cases to `/test-rigor`, and name an area that needs it.
- **Comments, docs and rules** that are no longer true, or explain too much.

The list isn't complete, so add whatever else makes the code hard to change. Note a bug when you see
one, but don't go looking for them.

Check each finding against the code before it goes in the plan, a subagent's included. Reproduce a bug with a
throwaway test. If you doubt that a split is feasible, try it and throw it away.

**It's fine to find little.** Say so rather than fill a plan with changes that don't earn their review.

## What doesn't excuse leaving something alone

I have overruled each of these:

- Another plan will change the file. Get ahead of it, so that the plan doesn't make things worse.
- Many files import it. Updating imports is cheap.
- It mirrors something else, or an earlier pass chose to leave it.

A good reason is that the change wouldn't make the code easier to work with.

## Ask me

Before you write the plan, ask me about the close calls with the question tool: what you lean towards leaving
alone, a name with two good choices, or a change that the learner would notice. Show a short example of
the code where it helps, and recommend an answer. Decide the rest yourself. If nothing is close, don't ask.

## Write it up

**Enough for one small PR**: make the changes now, without a plan. Run what `AGENTS.md` § Verifying a change
asks for, and open a PR whose title starts with “Maintainability pass:”, which is how the next pass finds it.

**More than that**: write `.claude/plans/maintainability-pass.md`, or `<area>-maintainability-pass.md` for one area.
Keep “maintainability” in the name, since the next pass looks for it. Follow `.claude/rules/plans.md`, and:

- **`## Context`** says what was surveyed, on which date and at which PR, and what was only skimmed.
- **`## Decisions`** holds my answers, what was left alone and why, and which PRs land before which step of
  another plan.
- **Moves and renames come first, each alone**, since everything after them would conflict. Then put in parallel
  whatever can be.
- **Each bug gets a fix in one of the PRs**, before any PR that moves its code.
- **Update another plan** where this one changes a name or a file that it mentions.

Then open a PR with only the plans, and don't start on the cleanup. Tell me the main problems you found, the
order of the PRs, the bugs, and what you left alone.
