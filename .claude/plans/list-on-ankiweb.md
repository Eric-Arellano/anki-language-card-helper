# List the add-on on AnkiWeb

## Context

The card helper is an Anki add-on, so that someone who isn't an engineer can install it on their own.
Pushing a tag drafts a GitHub Release with the `.ankiaddon`, as the README's "Releasing the add-on"
says. That is enough for anyone to start, so nothing in `learner-onboarding.md` waits for this plan.
What AnkiWeb adds is updates: Anki offers them for an add-on installed from there, while each new
version from GitHub Releases is a file to download and open by hand. AnkiWeb is also where Anki's
users look for add-ons.

- **How AnkiWeb takes an add-on.** An author uploads the `.ankiaddon` at
  [ankiweb.net/shared/addons](https://ankiweb.net/shared/addons). An update deletes the add-on's
  folder and keeps only its config and `user_files/`
  ([docs](https://docs.ankiweb.net/addons/addon-folders.md)).
- **AnkiWeb's rules for add-ons** ([terms](https://ankiweb.net/account/terms), read 2026-12-15):
  - An add-on must be licensed under AGPL3 or a compatible license, or it is taken to be AGPL3.
    MIT is compatible. The terms give Anki's AGPL as the reason ("as add-ons extend the computer
    version"), so they cover the code, and the CC BY-SA index rides beside it as an aggregate, with
    its own `LICENSE-dictionary.txt`.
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

## Decisions

- **The same file goes to both.** I upload the `.ankiaddon` from a published GitHub Release to AnkiWeb
  by hand, since AnkiWeb allows nothing else. So AnkiWeb never has a build that CI didn't make.
- **The AnkiWeb copy installs beside any other.** AnkiWeb names the folder for the add-on's number,
  where a GitHub Release and `just install-addon` both use `hebrew_card_helper`, `PACKAGE_NAME` in
  `hebrew_editor_dev/install.py`. So whoever moves to the AnkiWeb copy deletes the old one.
- **Releases are tried on a fresh macOS user account**, never in my real Anki.
- **My GitHub and AnkiWeb accounts can push code to learners' machines**, so both use 2FA.

## PR 1: List the add-on on AnkiWeb

- Needs the steps under "Before the listing", and "The first word sets up Anki" from
  `anki-setup-and-template-sync.md`, since whoever finds the listing has nobody to set up their deck.
- Upload the `.ankiaddon` from the latest GitHub Release as “Hebrew card helper”, the name in its
  manifest. The listing's text is a short pitch and a link to the site.
- The README's "Releasing the add-on" gains the upload, and the add-on's code on AnkiWeb.
- `/he/get-started/`, if it is up by then, installs the add-on by its AnkiWeb code instead of from
  the file, and tells whoever has the file how to move, as below.

## Verification

On a fresh macOS user account:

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

## Before the listing

These are mine to do, in any order:

- **Make the first GitHub Release**, as the README's "Releasing the add-on" says. `release.yml` has
  never run, so watch the run.
- **Check that my AnkiWeb account may upload an add-on**, well ahead, since a new account waits.

## Moving to the AnkiWeb copy

Whoever installed from a GitHub Release does this once:

1. Add any word in progress to the deck, since deleting the old copy deletes its `user_files/`.
2. Delete the old copy. Anki would otherwise load both.
3. Install from AnkiWeb, and set the Claude key again.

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
