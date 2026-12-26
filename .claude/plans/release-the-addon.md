# Release the add-on to learners

## Context

The card helper is an Anki add-on, so that someone who isn't an engineer can install it on their own.
Today only `just install-addon` installs it, from a checkout. `just package` makes the `.ankiaddon` a
learner could install, and CI can draft a GitHub Release with it, but nothing has been released.
What's left is the first release, for my partner, and then a listing on AnkiWeb, for a classmate.

- **Add-on distribution.** An author uploads a `.ankiaddon` (a zip of the folder's contents, with
  no `__pycache__`) at [ankiweb.net/shared/addons](https://ankiweb.net/shared/addons). An update
  deletes the add-on's folder and keeps only its config and `user_files/`
  ([docs](https://docs.ankiweb.net/addons/addon-folders.md)). A `.ankiaddon` from anywhere else,
  such as GitHub Releases, installs by double-clicking it if it holds a `manifest.json` with
  `package` and `name` ([docs](https://docs.ankiweb.net/addons/sharing)), but it has no listing to
  update from.
- **AnkiWeb's rules for add-ons** ([terms](https://ankiweb.net/account/terms), read 2026-12-15):
  - An add-on must be licensed under AGPL3 or a compatible license, or it is taken to be AGPL3.
    MIT is compatible. The terms give Anki's AGPL as the reason ("as add-ons extend the computer
    version"), so they cover the code, and the CC BY-SA index rides beside it as an aggregate.
  - Uploads go through the web page only. The terms permit no third-party API access, and Anki's
    staff have told authors that scripting the private upload endpoint breaks them.
  - An upload is limited to about 150 MB, compressed
    ([dae, 2024](https://forums.ankiweb.net/t/how-to-upload-big-addons-to-ankiweb/53471)).
  - A new AnkiWeb account waits an unpublished time before it may upload an add-on
    ([2025](https://forums.ankiweb.net/t/can-i-skip-the-add-on-new-account-waitlist/67912)), so
    the first upload is worth trying well before a release is due.
- **How an update reaches a learner** (`aqt/main.py`'s `maybe_check_for_addon_updates` and
  `aqt/addons.py`, in Anki 26.9.5). When a profile loads, Anki asks AnkiWeb for updates if a day
  has passed since it last asked or Anki itself was updated. It lists the updates in a dialog for
  the learner to accept, and asks them to restart Anki to finish. A learner can turn the check off
  in Preferences, or untick one add-on in that dialog, which Anki remembers. So an update usually
  arrives the first time a learner opens Anki a day after it is uploaded, and takes effect after
  the next restart.
- **The dictionary's license.** Wiktionary's text is under CC BY-SA 4.0
  ([Wiktionary:Copyrights](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)), and the index is
  adapted from it. So the add-on ships the index under that license, in `LICENSE-dictionary.txt`,
  with credit to Wiktionary's contributors. The MIT code beside it is aggregated with it, not adapted
  from it, so it stays MIT.

## Decisions

- **CI builds releases, from a dictionary I upload.** Pushing a tag has `release.yml` run
  `just package` and draft a GitHub Release with the `.ankiaddon`. I publish the draft and, once the
  add-on is listed, upload the same file to AnkiWeb by hand, since AnkiWeb allows nothing else.
  - The dictionary comes from a GitHub Release of its own, named for the dump date, which I upload
    from `data/`. `dictionary-source.json` names the date and the file's checksum, and packaging
    refuses any other file, so a tag always builds from the same dictionary, and its license file
    names the right dump.
  - *Rejected: a CI workflow that downloads the dictionary from kaikki.org, because a refresh is rare
    and I already download the file to try it.*
  - *Rejected: publishing the built index rather than the dictionary, because each change to
    `INDEX_SCHEMA_VERSION` would need another upload before the next release.*
- **The index stays built from kaikki.org's postprocessed file while it exists**, though its page
  marks it deprecated. `packages/dictionary/src/source.ts` has what a move to the raw extract would
  lose. Each refresh would also download 2.9 GB rather than 57 MB.
- **Publish the add-on to AnkiWeb**, because that is how a classmate gets updates without me. A
  `.ankiaddon` on GitHub Releases is enough for my partner and a few testers, so the listing is
  its own PR, last.
- **A release goes in the folder `hebrew_card_helper`**, `PACKAGE_NAME` in
  `hebrew_editor_dev/install.py`, the one `just install-addon` uses too. So a release replaces my
  copy and keeps its `user_files/`. AnkiWeb names the folder for the add-on's number instead, so its
  copy installs beside either one.
- **Releases are tried on a fresh macOS user account**, never in my real Anki.
- **My GitHub and AnkiWeb accounts can push code to learners' machines**, so both use 2FA.

## PR 1: The first GitHub release

- Needs "The first word sets up Anki" and "Later words keep Anki current" from
  `anki-setup-and-template-sync.md`, since importing my deck breaks my partner's Deck Overrides.
- The editor credits Wiktionary and names CC BY-SA 4.0, as the add-on's `LICENSE-dictionary.txt`
  does.
- Rewrite the README for developers only: learners start from the site.
- Push the first tag, as the README's "Releasing the add-on" says.
  `release.yml` has never run, so watch this run, and install the drafted file before publishing it.
- Give the file to my partner from GitHub Releases, for the first session in
  `learner-onboarding.md`. Nothing updates it until the AnkiWeb listing, so each new
  version is a file to download and install by hand.

## PR 2: List the add-on on AnkiWeb

- Check well before this PR that my AnkiWeb account may upload an add-on, since a new account
  waits.
- Upload the `.ankiaddon` from the latest GitHub Release as “Hebrew card helper”, the name in its
  manifest.
- Moving from a GitHub Release to the AnkiWeb copy, which my partner does once:
  - Delete the old copy first. Anki would otherwise load both.
  - Deleting it deletes its `user_files/` too, so the Claude key has to be set again, and a word in
    progress added first.
- A release for a classmate waits for this listing and for "Get started" in
  `learner-onboarding.md`.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots` for each PR, and
  `just lint && just check && just test`, which CI runs on Linux and Windows.

After PR 2, on a fresh macOS user account:

1. Install Anki, and install the add-on from AnkiWeb.
2. Open the card helper from the top bar and make a word without a Claude key, which sets up the
   deck. Then set a key from the Tools menu and make one with it. Confirm nothing the page receives
   contains the key.
3. Paste a mistyped key and confirm the dialog refuses it. Replace the key with a new one, revoke
   the old one in the Console, and confirm the next Claude click works without restarting Anki.
   Then confirm a revoked key that was already set makes the editor say it was refused.
4. Click Don't Allow when macOS asks about Downloads, and confirm Anki stays responsive and the audio
   box says how to allow it. Then allow it, attach a Forvo download, edit an existing note and save
   it.
5. Upload a new version and confirm the update arrives.

## Open

- **Open:** who checks a release on Windows by hand, for what CI can't: whether Anki's webview
  lists a Hebrew voice, typing with a Hebrew keyboard, and dropping a file from Explorer. A
  classmate on Windows trying a GitHub Releases build would do. Known differences, which the
  code handles and CI covers:
  - Downloads is asked of Qt (`QStandardPaths`), not assumed to be `~/Downloads`;
  - ⌘W, or Ctrl+W on Linux, closes the window through Anki's own shortcut, which Windows lacks, so
    Alt+F4 does there;
  - `0600` on `user_files/claude-key` means nothing on Windows, where the user's own folder is
    what keeps other accounts out.
