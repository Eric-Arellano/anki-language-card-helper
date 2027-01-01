# Hebrew Card Helper

**Learning Hebrew? Start from
[the site](https://eric-arellano.github.io/anki-language-card-helper/he/).** This README is for
building and changing the code.

This repo holds an Anki add-on that makes Hebrew flashcards. You type a word, and the add-on's editor
looks it up offline, checks your deck for it, and adds it to Anki when you click.

![The editor with the noun חתול typed in and filled in from Wiktionary: its pointed spelling, root
and meaning.](apps/docs/src/assets/showcase/hero.png)

## Install it in your Anki

You need:

- [Anki](https://apps.ankiweb.net/) desktop.
- [Node.js](https://nodejs.org/) 24 or newer, and [pnpm](https://pnpm.io/installation).
- [uv](https://docs.astral.sh/uv/) and [just](https://just.systems/).
- The dictionary, an extract of English Wiktionary's Hebrew entries. On
  [kaikki.org's Hebrew page](https://kaikki.org/dictionary/Hebrew/), download the postprocessed
  JSONL, about 60 MB, and save it as `data/kaikki.org-dictionary-Hebrew.jsonl`.

Then build the add-on and copy it into your Anki:

```sh
just install-addon
```

Restart Anki, and click “Hebrew card helper” in its top bar. Your first word makes the `Hebrew` deck
and note type. The editor writes a note only when you click Add to deck or Save changes, and never
deletes one.

To update, pull and run the command again. Your Anki runs that copy, so no other change in this
folder reaches your deck. If only the editor changed, closing the card helper's window and opening it
again is enough. Finish the word you are on first, since a new build starts without it.

To pick up a newer Wiktionary, download the file again and rerun `just install-addon`.

### Claude

Claude is optional. Without an Anthropic API key, the editor hides it, and everything else works.
[The site](https://eric-arellano.github.io/anki-language-card-helper/he/claude/) says how to get a
key. Set it in either place:

- In the card helper, click Settings.
- In a `.env` file at the top of this folder, which git ignores, write `ANTHROPIC_API_KEY=sk-ant-...`.
  Then rerun `just install-addon`, which replaces a key you set in Settings.

If you use git worktrees, set the key in the main one. Worktrunk and Claude Code desktop copy `.env`
into each worktree they make. When you change the key, change it in each worktree you still use.

## Develop

[`AGENTS.md`](AGENTS.md) holds the rules for changing the code, and
[what to run](AGENTS.md#verifying-a-change) before you call a change done.

These commands open the editor. Only the last touches your own deck:

| Command                 | Opens the editor in                     | Deck      | Claude         |
| ----------------------- | --------------------------------------- | --------- | -------------- |
| `pnpm sandbox`          | a browser, reloading as you save        | throwaway | recorded, free |
| `just sandbox-anki`     | a second Anki                           | throwaway | real, billed   |
| `just sandbox-anki-dev` | that second Anki, reloading as you save | throwaway | real, billed   |
| `just install-addon`    | your own Anki, after a restart          | your own  | real, billed   |

Your own Anki may stay open beside any sandbox. A change to the Python always needs a restart.

### The sandbox in a browser

`pnpm sandbox` runs Anki's own engine on a throwaway collection of three sample words, with a small
test dictionary. It needs neither Anki desktop nor the downloaded dictionary.

```sh
pnpm sandbox                 # the three sample words
pnpm sandbox same-meaning    # plus the notes a scenario in tests/scenarios/ names
pnpm sandbox no-claude-key   # the editor as it is without a key
```

Add to deck and Save changes land in the sandbox, and Ctrl-C deletes it. The terminal shows how to
start over from a scenario without restarting.

Claude replays replies recorded from real calls, which a scenario such as `claude-examples-sefer`
queues. Nothing bills your key, even with one in `.env`. The sandbox's pictures are from Wikimedia
Commons, and every recording is the same tone.

### The sandbox in Anki desktop

To try what only Anki's own window has, such as its Tools menu or its bridge to the page, open a
second Anki that has the add-on installed, with the dictionary if you have downloaded it:

```sh
just sandbox-anki
```

Then click “Hebrew card helper” in the top bar. This Anki starts empty, as a learner's does, so your
first word sets it up. Quitting it deletes everything you did there.
After a change to the editor or the Python, quit it and run the command again.
`just sandbox-anki-dev` opens the same Anki with the editor from a dev server.

Claude is real here. Each launch gives this Anki the key from `.env`, and Claude's clicks are billed.
To try the add-on without a key, open Settings and click Remove key, which lasts until the next
launch.

### Screenshot tests

`apps/editor/e2e/__screenshots__/` holds an image of each state of the editor that the specs
beside it reach, and CI fails when the editor renders one differently. The failed run's
`screenshots` artifact then holds the images CI rendered, ready to commit, and `screenshot-diffs`
shows what changed.

To compare locally, you also need Docker, for the browser that takes them, and
[oxipng](https://github.com/oxipng/oxipng) to write an image (`brew install oxipng`):

```sh
pnpm test:screenshots word      # compare one section's images, or every image without a name
pnpm screenshots:update word    # rewrite the images that changed, after a change you meant
```

The first run pulls Playwright's browser image, a couple of gigabytes, and leaves its container
running for the next.

### The note type

The editor is built for the `Hebrew` note type, which `packages/anki/src/note-type.ts` describes.
To adapt the editor, edit that file. After you edit a card template or the Styling in Anki, run
`pnpm snapshot-note-type` to record them in the repo.

### Claude's prompts

To see how Claude does after you change a prompt or its settings, run an eval:

```sh
pnpm eval check          # grade the answers you have, for free, and see what the rest would cost
pnpm eval check --pay    # ask Claude for the rest, which bills your key
```

| Eval | What it does | A full run |
| --- | --- | --- |
| `check` | Reviews notes with mistakes planted in them | $0.20 |
| `meanings` | Grades how Claude improves the meanings of a set of words | Under $1 |
| `examples` | Grades examples by a few rules, and prints them for you to read | $0.10 |
| `fill` | Does all three steps on 20 words, as a learner would, and prints each card | $0.45 |
| `fill-more` | The same on 60 other words | $0.80 |

Each answer is saved in the `.git` folder, which all your worktrees share, and is used again until its
prompt, its case or the settings change. So after you edit a prompt, `--pay` asks only for what the edit
changed. To compare with `main`, run the same eval there, which is free if it has run before.

`--only kelev` runs only the cases whose name holds “kelev”, and `--verbose` prints every answer.
Claude doesn't always answer the same, so `--runs 3` grades three answers to each case.

### The list of Hebrew splits

Everyday Hebrew splits some English between words, as “to know” is לדעת for a fact and להכיר for a person.
`apps/editor/src/lib/hebrew-splits/verdicts.json` lists such words. After you download a newer dictionary,
bring it up to date:

```sh
pnpm hebrew-splits:find-candidates       # list the English that common words share, for free
pnpm hebrew-splits:ask-claude            # see what is new, and what asking about it would cost
pnpm hebrew-splits:ask-claude --pay      # ask Claude, which bills your key
```

The first command needs a list of frequent Hebrew spellings. Save
[`he_50k.txt`](https://github.com/hermitdave/FrequencyWords/blob/master/content/2018/he/he_50k.txt) in
`data/`.

Claude is asked only about what is new or changed. It answers in batches, which cost half as much but
can take an hour or more. You can stop a run at any time, and the next one picks up its answers, from any
worktree. Add `--limit 40` to try a sample first, and read the verdicts that it prints.

### The site

The site is for learners. Its pages are Markdown in `apps/docs/src/content/docs/`, built with
[Starlight](https://starlight.astro.build/), and each push to `main` publishes it to GitHub Pages.

```sh
pnpm site                       # preview at http://localhost:4321/anki-language-card-helper/he/
pnpm site:check-external-links  # after you add a link to another site
pnpm showcase                   # retake the pictures and cards in apps/docs/src/assets/showcase/
just anki-screens               # retake the pictures of Anki's own windows
```

Nothing compares those pictures, so retake them when they would mislead, as after an Anki update.
`pnpm showcase` takes them from the sandbox, and `just anki-screens` from Anki desktop on a scratch
folder.

## Releasing the add-on

A release is one file, `hebrew-card-helper.ankiaddon`, which someone installs by opening it. To
release what is on `main`, push a tag named for today's date, such as `v2026.12.27`. CI then builds the
file and drafts a GitHub Release with it. Without the `v`, CI ignores the tag:

```sh
tag=v$(date +%Y.%m.%d)
git fetch origin && git tag "$tag" origin/main && git push origin "$tag"
```

Try the drafted file on a spare macOS user account, so it never touches your own deck. Then publish
the draft on GitHub.

To build the file from your checkout instead, run `just package`, which writes it to
`apps/addon/dist/`.

### Ship a newer dictionary

Every release ships the dictionary that
[`dictionary-source.json`](apps/addon/src/hebrew_editor_dev/packaging/dictionary-source.json) names, and
`just package` refuses any other. CI takes it from a GitHub Release of its own. To ship a newer one:

1. Download it into `data/`, as in [Install it in your Anki](#install-it-in-your-anki).
2. Put the date of its Wiktionary dump, which kaikki.org's page gives, and its `shasum -a 256` in
   `dictionary-source.json`.
3. Run `just upload-dictionary`, which takes the date from that file, and then merge the change. It
   needs the [GitHub CLI](https://cli.github.com/), signed in.

## Licenses

The code is [MIT](LICENSE). Wiktionary's content, including the dictionary extract, any test
fixtures taken from it and the forms in the sample notes, is
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and keeps that license. The editor
ships the Noto Sans and Noto Sans Hebrew fonts, under the
[SIL Open Font License](apps/editor/static/fonts/OFL.txt).
