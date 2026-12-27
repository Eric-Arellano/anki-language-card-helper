# A listening feed built from my deck

## Context

My gap is listening. Anki gives every word a Listening card, but single words aren't
comprehension. HebrewPod101's short vocab episodes didn't help much, the textbook has no audio,
and an italki tutor is too expensive to see often. What does work is Streetwise Hebrew: full
sentences with English scaffolding.

So: short, casual dialogues, written almost entirely from words my deck says I know, plus 3–5
words I'm learning. Each is read aloud with a different voice per character. They reach Pocket
Casts on my iPhone as a podcast I can play on the subway, with the transcript in the show notes:
pointed Hebrew, unpointed Hebrew and English. My partner may want it later.

This is a second tool in this repo, beside the editor. It reuses what the editor already has,
which the workspace already shares as packages:
- the Hebrew keys in `@anki-hebrew/hebrew`;
- the dictionary index, which already maps an inflected form to its lemma, in
  `@anki-hebrew/dictionary`;
- the allowlisted Anki client, in `@anki-hebrew/anki`;
- the Claude client, with its fakes, in `@anki-hebrew/claude`, and the editor's evals as a model.

The starting brief came from a chat with Claude on the web. Where this plan departs from it, the
reason is under Decisions.

### What was established

- **Claude has no text-to-speech.** Anthropic's API takes and returns text, so Claude writes and
  reviews the dialogues, and a speech service reads them.
- **Google Chirp 3 HD speaks Hebrew** (he-IL, added December 2025), with about 30 voices shared
  across languages. It costs $30 per million characters, so a ~1,500-character dialogue is about
  $0.05 ([docs](https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd),
  [pricing](https://cloud.google.com/text-to-speech/pricing)).
- **Azure has only two Hebrew voices**, Hila and Avri, both from 2020. Gemini's multi-speaker
  TTS has Hebrew in Preview, with at most two speakers. Whether ElevenLabs' dialogue model handles
  Hebrew is unconfirmed.
- **The index already lemmatizes.** Its `keys` table files inflected forms under their lemma:
  - אוהבת → אהב, הלכתי and נלך → הלך, ילדים → ילד;
  - the suffixed prepositions too: לי → ל־, אותך → את, איתו → עם, שלי → של, ממנו → מן.

  A prefixed word is not a key. בבית and והילד find nothing, and לבית finds only the verb ביית.
- **Dicta's diacritizer runs locally.** `dicta-il/dictabert-large-char-menaked` is CC BY 4.0.
  `dicta-onnx` on PyPI is a 4 kB wrapper that runs it with ONNX; the weights are a separate
  download.
- **`main` is protected by a ruleset**: every change needs a squash-merged PR with CI passing, and
  nothing bypasses it. Other branches are unprotected.
- **This repo has no release yet.** Its Pages site is the learner site, which
  `.github/workflows/pages.yml` builds from `apps/docs/` into the root's `_site/`.
- **macOS ships `afconvert`**, which encodes WAV to AAC, so making an `.m4a` needs nothing
  installed.

## Decisions

- **It lives in this repo, as a second app in the pnpm workspace.** Code goes in
  `apps/listening/`, as `@anki-hebrew/listening`, and episodes in a top-level `episodes/`. It
  imports `hebrew`, `anki`, `dictionary` and `claude` from `packages/`, and nothing imports it.
  - *Rejected: a separate repo, because it would lose the Hebrew keys, the index, the Anki and
    Claude clients and the fakes, or copy them.*
  - *Rejected: a top-level `listening/` in the one npm project, importing through `#lib/*`,
    because `#lib/*` reaches every editor module, so nothing would keep the tool to the shared
    parts.*
- **`apps/listening/src/` follows the rule that a directory says what its files may touch.**
  - Pure modules sit at its top: the story schema, coverage, joining audio, the feed.
  - `src/io/` holds whatever reaches Anki, Claude, Google, `gh` or the disk.
  - `src/cli.ts` is the entry point: `pnpm listening <command>` from the root.
  - Node runs it directly. No package imports `$app/*`, so nothing it imports needs Vite.
- **Everything that makes an episode runs on my Mac; CI only publishes the text.**
  - On my Mac: `new` reads my deck, has Claude write and review the dialogue, and has Nakdan point
    it. `render` makes the audio, and `upload` puts it in the release.
  - Then I commit the episode's JSON, which now holds the audio's URL, and open a PR. A few
    episodes can share one PR.
  - When the PR merges, the Pages workflow builds `feed.xml` and the transcript pages from the
    committed text. It sends nothing to Claude or Google, needs no key, and never touches audio.
    Pocket Casts picks the new episodes up from the feed.
  - Making episodes stays local because:
    - the deck is reachable only while Anki desktop runs on my Mac;
    - Nakdan's model lives in my `data/`;
    - `afconvert` is macOS-only;
    - keeping the API keys out of CI means no repo secrets.
- **Episodes are public and committed to `episodes/` on main, through PRs.** I batch a few into
  one PR; the PR is where I skim the transcripts before they go out. Main is exactly what's
  published.
  - Each episode is one JSON file: `episodes/YYYY-MM-DD-slug.json`.
  - `episodes/cast.json` holds the recurring characters.
  - `episodes/tutor-corrections.md` holds my tutor's corrections.
  - A test parses every committed episode against the schema.
- **Audio never enters git.**
  - Audio is rendered into gitignored `data/listening/`.
  - It is uploaded as assets of one GitHub release, `episodes`, marked not-latest so add-on
    releases stay latest. Audio can be rebuilt from the text.
  - *Rejected: audio committed for Pages, because it would sit in every clone's history,
    and a Pages site is capped at 1 GB.*
  - *Rejected: Cloudflare R2 to start, because it needs an account, keys and request signing,
    and gains only getting an episode onto the phone before its PR merges.* It is the fallback if
    podcast apps won't play a release asset.
- **Pages serves the feed at `/listening/`, built in CI from `episodes/`.** The Pages workflow
  on push to main runs `apps/listening/src/build-site.ts`. That script is pure and needs no keys. It
  writes:
  - `feed.xml`, whose enclosures point at the release assets;
  - one transcript page per episode.

  The feed keeps to `/listening/`, so the site's root stays the learner site's.
- **Google Chirp 3 HD reads the dialogues.** It is called by plain `fetch` to its REST API with
  `GOOGLE_TTS_API_KEY`, so there is no SDK.
  - Each line is synthesized alone, as LINEAR16, with its speaker's voice.
  - TypeScript joins the PCM with about 0.5 s of silence between turns. `afconvert` then encodes
    mono AAC `.m4a`.
  - Joining is a pure function, and it yields per-line timings for a time-synced transcript
    later.
  - Each line's audio is cached by its text and voice, so a re-render bills nothing new.
  - *Rejected: ffmpeg, because `afconvert` does the one encode we need with nothing to install.*
  - *Rejected: Azure first, because two voices can't voice two characters of the same gender.*
- **One rendition per episode, at natural speed.** Pocket Casts slows playback when I want it
  slower. *Rejected: a slow rendition in the file, because the player already does that.*
- **Claude writes and reviews, through the existing `askForStructured`.** Both use Opus 5.5 with
  the server-side fallback the editor already uses.
  - Both start at `high` effort, since each runs once per episode; PR 7's eval tunes it.
  - The reviewer runs in a fresh context, with its own prompt and my tutor's corrections as
    examples.
  - *Rejected: a reviewer from another model family, because it adds a second AI provider and
    key.* My tutor's batch review is the independent check.
- **The generator never writes niqqud, and never chooses voices.**
  - It writes unpointed Hebrew and English per line, each line with a `speaker` and an
    `addressee`.
  - Code assigns voices from `cast.json` by gender, so a female character always gets a female
    voice. The reviewer checks first-person forms against the speaker's gender and second-person
    forms against the addressee's.
  - Most dialogues mix genders, so both sets of forms come up.
- **Code, not Claude, measures coverage.**
  - Each word resolves to its candidate lemmas through the index, trying the word as written and
    with each clitic prefix stripped (ו ה ב כ ל מ ש and their clusters). The prefix splitting is
    a pure function in `packages/hebrew/`.
  - A word counts as known when any candidate is the lemma of a word in my deck. Cast names are
    skipped, and a word that resolves to nothing is listed, never counted as known.
  - Below 95% known, excluding the target words, the generator gets one retry with the unknown
    words named. If it still falls short, the run stops and shows the list.
  - *Rejected: Claude's own `lemmas_used`, because it would grade its own homework.*
- **My deck is read with two searches**, using only `findNotes` and `notesInfo`, which are
  already allowlisted:
  - known words: `"note:Hebrew" -is:new`;
  - this fortnight's words, the source of the 3–5 target words: `introduced:14`.

  It reads through AnkiConnect, which my own Anki keeps beside the add-on. The
  last snapshot is cached in `data/listening/`, so a run with Anki closed uses it and says so.
  *Rejected: committing `vocab.json`, because nothing runs where Anki isn't, and it would churn
  every PR.*
- **Recent episodes come from `episodes/` itself.** The last 25 summaries go into the generator's
  prompt. Exposure counts, if they come later, are computed from the committed episodes, not kept
  in a second file.
- **Dicta's Nakdan points the transcript.**
  - It runs as a PEP 723 script, `apps/listening/vocalize.py`, under `uv run`. It takes the lines as
    JSON on stdin and returns them pointed.
  - I put the model in `data/`, as I do the dictionary.
  - The pointed text is stored and shown exactly as Nakdan gives it. `spellsWord` warns if Nakdan
    changed a word's letters.
  - The site and the show notes credit Dicta, per CC BY 4.0.
  - Whether the voice reads the pointed or the unpointed text is settled by the listening test in
    PR 5.
- **Commands that spend or publish ask first.** `new` calls Claude and `render` calls Google,
  which cost money; `upload` publishes. `.claude/settings.json` gets `ask` rules for those three
  `pnpm listening` subcommands, since the root's scripts are otherwise allowed. AGENTS.md's hard
  rules gain the listening tool's hosts: `api.anthropic.com`, Google's Text-to-Speech API, and
  GitHub through `gh`. Each is reached only from `apps/listening/src/io/` and only when I run a
  command. Each command's `ask` rule and host land in the PR that adds the command: PR 2 for
  `new`, PR 5 for `render` and PR 6 for `upload`.
- **Textbook mode is dropped.** Typing in dialogues is too much work, and the textbook's text
  couldn't go in a public repo anyway.

## PR 1: Score any Hebrew text against my deck

- `packages/hebrew/src/prefixes.ts`: a word's candidate splits into a clitic prefix and a stem, tested
  with real words, including ones where the prefix letters belong to the stem (מכונית, שולחן).
- `src/coverage.ts`: words → candidate lemmas → known, unknown or unresolved, given a lemma
  lookup and my known lemmas. The lookup is `@anki-hebrew/dictionary`'s, on the local index.
- `src/io/vocab.ts`: the two deck searches through `createAnkiClient` and `searchByNoteType`
  from `@anki-hebrew/anki`, plus the cached snapshot.
- `pnpm listening coverage <file>` prints the known share and the unknown words for any
  text. This is also the brief's scorer for native material such as song lyrics or a podcast
  transcript.
- Wiring: `apps/listening/` as `@anki-hebrew/listening`, with its own tsconfig and vitest
  config, and a root `listening` script. A short `apps/listening/README.md`, linked from the
  README.

## PR 2: Write a dialogue from my deck

- `src/story.ts`, the zod schema of an episode: `title`, `summary`, `cast`, `lines` (each
  with `speaker`, `addressee`, `text`, `english`) and `targetWords`. Later PRs add `pointed` and
  `audio`.
- The generator's prompt gets:
  - my known words with glosses and gender, and the target words;
  - the last 25 summaries and `cast.json`;
  - the rules: casual spoken Israeli Hebrew, no calques, mixed genders, 20–30 lines.
- Then the coverage check, with its one retry.
- `pnpm listening new` writes `episodes/<date>-<slug>.json`. It adds a new character to
  `cast.json` with an unused voice of their gender.
- Tests use a reply recorded from one real call (asked for first) in `tests/fixtures/claude/`.

## PR 3: Have Claude review each dialogue

- The reviewer's prompt checks:
  - grammar;
  - gender agreement with the speaker and the addressee;
  - naturalness and calques;
  - spoken register and level.

  It gets `episodes/tutor-corrections.md` as examples. Its answer is the issues by line, each
  with a fix.
- `new` applies the fixes and checks coverage again. An episode is written only once the review
  finds no error. A second failed review stops the run and shows the issues.

## PR 4: Point each dialogue with Dicta's Nakdan

- `apps/listening/vocalize.py`, with `dicta-onnx` pinned inline and locked with `uv lock --script`.
  The dependencies need approval in this PR. `just lint` runs ruff on it too.
- `new` stores each line's `pointed`. TypeScript tests use a fake vocalizer, since CI has no
  model.

## PR 5: Render a dialogue as audio

- `src/audio.ts`: join PCM clips with silence and wrap them as WAV. Pure, tested on real
  clips.
- `src/io/speech.ts`: the Chirp 3 HD request and the per-line cache, tested against a
  mocked `fetch` and one recorded reply.
- `pnpm listening render <episode>` writes `data/listening/<slug>.m4a`.
- The listening test comes first; see "Choosing the voices".

## PR 6: Publish episodes as a podcast

- `pnpm listening upload` sends each unpublished episode's `.m4a` to the `episodes` release
  with `gh release upload --clobber`. It records the asset URL, byte size and duration in the
  episode's JSON, so the site build needs no audio.
- `src/build-site.ts` writes:
  - `feed.xml`: RSS 2.0 with the `itunes` namespace, and each item's show notes listing per line
    the speaker, pointed Hebrew, unpointed Hebrew and English, marked right-to-left;
  - a transcript page per episode, linked from its show notes.

  Pure, with tests on committed episodes.
- `.github/workflows/pages.yml` gains a step that builds into `_site/listening/`, after the docs
  build and before the upload. The link check that runs there fails on a page that
  `apps/docs/scripts/published-paths.ts` doesn't list, so it has to let episodes' pages through.

## PR 7: An eval for the review

- An eval in `apps/listening/evals/`, run like the editor's, runs the reviewer on real generated
  dialogues with mistakes planted in them, like the `check` eval: a wrong-gender verb, a calque,
  a formal word. It sets the effort for both prompts.

## Verification

- `pnpm lint && pnpm check && pnpm test` for every PR; `just lint` too from PR 4.
- PR 1: `coverage` on an example sentence from my deck scores 100%. On a paragraph of real
  Hebrew, its unknown words are words I don't know.
- PRs 2–3: one real run (asked for first) gives a dialogue I can follow at my level, with the
  review's issues fixed, and coverage at or above 95%.
- PR 5: the listening test's results are recorded in this plan.
- PR 6: after merge, Pages deploys. Pasting the feed's URL into Pocket Casts' search subscribes.
  An episode downloads and plays offline, and its show notes read right to left.
- Cost per episode, Claude plus Google, measured and noted beside `CLAUDE_CALL_COST`'s
  measurement.

## Choosing the voices

Before PR 5, one script tries Chirp 3 HD:
- **Voices:** list the he-IL voices, and pick at least two per gender that sound natural.
- **Niqqud:** render minimal pairs with Wiktionary's pointing (סֵפֶר, סַפָּר, סָפַר) to learn
  whether Chirp follows niqqud. If it does, Chirp gets Nakdan's pointed text; if not, the
  unpointed text, and niqqud serves only the transcript.
- **Key:** confirm that an API key restricted to the Text-to-Speech API works, with no service
  account.

If Chirp fails at Hebrew, try Azure, though it has only one voice per gender.

## Steps for me

- In Google Cloud: create a project, enable the Text-to-Speech API and billing, and create an API
  key restricted to that API. Then add `GOOGLE_TTS_API_KEY` to `.env`.
- Download the Dicta model into `data/`, as `apps/listening/README.md` will say.
- Create the `episodes` release once, not-latest.
- Every few weeks, send my tutor a batch of transcripts, and add their corrections to
  `episodes/tutor-corrections.md`.

## Later

- Steer each dialogue toward the known words I've heard least, counted from committed episodes.
- A time-synced transcript through `podcast:transcript`, from the per-line timings.
- Try whole-dialogue engines against Chirp on one script: Gemini multi-speaker and ElevenLabs.
- Run `new` on a schedule, or from a skill that opens the weekly PR.
- Sentence cards mined from episodes. They need an editor flow, since only Add to deck may add a
  note, and they cost review time within my daily budget.
- Make an episode in the card helper, as a third tab beside “Word” and “Word sets”
  (`claude-prepares-word-sets.md`), once episodes have proved worth it to me. Publishing the podcast would stay
  here. Three things stand in the way:
  - the voices need a Google Cloud key, which is harder to get than a Claude key, and `AGENTS.md` lets the app
    reach only Anthropic;
  - Nakdan's model is a large download, and needs an ONNX runtime inside Anki's Python;
  - `afconvert` is only on a Mac. Anki's own recorder encodes MP3 with `lame`, which may do instead.
- A second learner, my partner: a second episodes folder and feed path, if they want episodes
  from their own deck.

## Open

- **Open:** whether Pocket Casts plays an enclosure that redirects from `github.com` to GitHub's
  asset host. If not, audio moves to R2 and the feed stays on Pages.
- **Open:** whether Pocket Casts keeps right-to-left markup in show notes. If not, the transcript
  page carries the Hebrew.
- **Open:** whether the learner site renders the transcript pages, for its look and its handling
  of right-to-left text, rather than `build-site.ts` writing plain HTML.
- **Open:** whether "known" should mean any card past new, or only the Listening card. I reset
  the deck to new on 2026-12-06, so for a while `-is:new` counts far fewer words than I know.
- **Open:** whether Nakdan points a line better with the line before it as context.
- **Open:** how often prefix stripping counts an unknown word as known, by a stem that happens
  to be a known word. Check on real dialogues in PR 1.
