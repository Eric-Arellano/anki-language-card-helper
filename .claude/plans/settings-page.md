# Settings in the card helper, the Claude key among them

## Context

The add-on puts two items in Anki's Tools menu: the card helper, and “Set up Claude for Hebrew card
helper”. They look like two tools, but the second is one setting of the first. More settings are coming:
`choose-cards-per-word.md` turns Writing and Listening cards on or off for the whole deck.

So the card helper gets a Settings page. The Claude key moves there, and the second menu item goes. Nothing
has been released, so no installed copy names that item yet. This is best landed before the first GitHub
Release.

### What was established

2026-12-27:

- **The rule that the page never sees the key buys little.** Injected script is unlikely: no component uses
  `{@html}`, and the window loads nothing but the editor. What's left is a malicious npm package inside a
  release. It could take a key as it is pasted, and spend what credit is left on it. It could already spend
  that credit through the pass-through. The key's file is readable by any other add-on, too.
- **The page's policy blocks `fetch` to another site, but not an image**, whose URL can carry data out. Only
  `connect-src` is set, in `apps/editor/vite.config.ts`.

## Decisions

- **One way in.** The top bar link and one Tools menu item open the card helper, and “Settings” is in its
  header. *Rejected: a settings window in Anki, with a Tools menu item of its own, because it is a second
  tool to find and a second kind of UI to maintain.*
- **The learner pastes the key in Settings.** The page can save, check or remove a key, but no answer from
  the add-on holds one, so a saved key can't be read back. *Rejected: a small Anki window that opens from
  Settings, because the risk above doesn't justify a pop-up and its Qt code.*
- **A setting is a choice the learner makes once for every word, and that Anki has no place for.** Daily
  limits and retention stay in Anki's deck options.
- **The deck's name isn't a setting.** The site tells learners to click “Hebrew”, so the name stays fixed and
  a renamed deck is still a problem to fix. *Rejected: finding the deck by its ID after a rename. Cards do
  land in the renamed deck, but the site would name one that the learner no longer has.*
- **Each setting is kept where it belongs.** The key stays in the add-on's private folder, and what is about
  the deck goes in Anki's own config, which syncs.
- **A setting takes effect when it is changed**, with no button that saves them all. Only the key has a “Save
  key” button, since Anthropic checks the key first.
- **“Settings” is always in the header, and “Done” goes back to the word.** Settings covers the word in
  progress without unmounting it, so a check or a save under way isn't lost. *Rejected: a route for each
  screen, because the window refuses to load any URL but the editor's.*

## PR 1: The page loads nothing from another site

- The policy in `vite.config.ts` lets the page load only from its own origin, and `blob:` for attachments.
- The comment there says what is left: a script could still open a link in the learner's browser, where they
  would see it.
- Check images, audio, the computer voice and Copy details in `just sandbox-anki` as well as
  `pnpm sandbox`, since Anki adds scripts of its own to the page.

## PR 2: A Settings page holds the Claude key

- A header above the editor, in `+page.svelte`, holds “Settings”. `claude-prepares-word-sets.md` adds its
  tabs there.
- While Settings shows, the hidden editor ignores what it hears on the whole window: Cmd+Enter in
  `SaveBar.svelte`, and paste and drop in `ImagesInput.svelte` and `AudioInputs.svelte`. Otherwise Cmd+Enter
  in Settings could add a word.
- The Claude section says what `key_dialog.py` says today, in the same states: no key, a key being checked,
  one that works, one refused, and Anthropic not answering.
- `api.py` gains the requests that save, check and remove the key. Saving asks Anthropic first, as the dialog
  does. Neither an error's details nor a log holds the key, and the word in progress never does.
- `ClaudeStatus.svelte` and the refusal in `claude_pass_through.py` name Settings instead of the Tools menu,
  and the header's line links to it.
- `AGENTS.md`'s rule on reaching Claude says that the page can save a key but never read one, and that
  Settings checks a key when it opens or saves one.
- The sandbox's stand-in for Anthropic answers the key check, so `pnpm sandbox` and the screenshots cover each
  state without a real key.
- Tests: no answer under `/api/` holds a saved key; Cmd+Enter and a pasted image do nothing to the word while
  Settings shows; and the word is unchanged on the way back.

## PR 3: Remove the Claude key window

- Gone: `gui/key_dialog.py` and its tests, its Tools menu item, and the `claudeaccess` event with
  `watchClaudeAccess`, since the page now changes the key itself.
- `/he/claude/` and `/he/privacy/` name Settings, and so does the README. The picture of the window comes from
  `pnpm showcase` instead of `just anki-screens`.

## Verification

- `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and `just lint && just check && just test`, and
  CI's Screenshots job.
- In `just sandbox-anki`, type half a word, open Settings, and click “Done”. The word is still there.
- With my key, in `just sandbox-anki`: save it, replace it with a mistyped one, which is refused, and remove
  it. Claude's buttons come and go without reopening the window. Checking a key is free.
