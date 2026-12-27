# Settings in the card helper, the Claude key among them

## Context

The card helper has a Settings page, where the learner saves, checks or removes their Claude key. The add-on
still has the window that did so before, “Set up Claude for Hebrew card helper” in Anki's Tools menu. It
looks like a second tool, and is one more place to keep the same messages, so it goes. Nothing has been
released, so no installed copy names it yet. This is best landed before the first GitHub Release.

### What was established

2026-12-27:

- **The rule that the page never sees the key bought little.** Injected script is unlikely: no component uses
  `{@html}`, and the window loads nothing but the editor. What's left is a malicious npm package inside a
  release. It could take a key as it is pasted, and spend what credit is left on it. But the policy in
  `apps/editor/vite.config.ts` lets the page load nothing from another site, so the easy way left to send the
  key out is a link that opens in the learner's browser, where they would see it. The package could already
  spend that credit through the pass-through. The key's file is readable by any other add-on, too.

## Decisions

- **One way in.** The top bar link and one Tools menu item open the card helper, and “Settings” is in its
  top bar. *Rejected: a settings window in Anki, with a Tools menu item of its own, because it is a second
  tool to find and a second kind of UI to maintain.*
- **The learner pastes the key in Settings.** The page can save, check or remove a key, but no answer from
  the add-on holds one, so a saved key can't be read back. *Rejected: a small Anki window that opens from
  Settings, because the risk above doesn't justify a pop-up and its Qt code.*

## PR 1: Remove the Claude key window

- Gone: `gui/key_dialog.py` and its tests, its Tools menu item, and the `claudeaccess` event with
  `tell_claude_access` and `watchClaudeAccess`, since the page now changes the key itself.
  `ClaudeSettings.svelte` already has the window's messages, and `tests/gui/test_settings.py` covers a key
  saved and removed over the bridge.
- `claude_key.py` says why no Anki window takes the key.
- `/he/claude/` and `/he/privacy/` name only Settings, and so do the README and `AGENTS.md`'s rule on
  reaching Claude. The picture of the window comes from `pnpm showcase` instead of `just anki-screens`.

## Verification

- `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and `just lint && just check && just test`, and
  CI's Screenshots job.
- With my key, in `just sandbox-anki`: save it, replace it with a mistyped one, which is refused, and remove
  it. Claude's buttons come and go without reopening the window. Checking a key is free.
