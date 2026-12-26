# Fix what a correctness pass on the add-on found

## Context

The add-on now answers the page, writes to the collection and holds the Claude key. I asked for a
pass over its Python, and the TypeScript that talks to it, for correctness and safety before
`anki-setup-and-template-sync.md` builds on both. The pass left Hebrew text alone.

The writes themselves held up: their checks, the duplicate and stale-note refusals, and closing with
the profile. What broke is around them.

### What was established

Each was reproduced on 2026-12-26, except where it says otherwise: in headless Anki 26.9.5 with a
dummy key and throwaway collections, or in the page's own tests with a stubbed add-on.

- **Any script on a card can read the Claude key and the word in progress.** `menus.py` exports
  `web/.*`, and Anki matches that against the path before it resolves `..`. It then checks only that
  the file is somewhere in the add-ons folder. From Anki's main window, where cards are reviewed,
  `fetch('/_addons/<add-on>/web/..%2fuser_files/claude-key')` answered 200 with the key. A shared
  deck's template can hold such a script, and can send what it reads anywhere.
- **“Next word” throws away an unsaved edit without asking.** Add a word, fix a typo, click “Next
  word”, and the fix is gone. The header's “Start a new word” does ask, but isn't offered for a word
  just added.
- **What is typed while a save is under way goes wrong, in two ways.** `SaveBar` reads the draft
  again after each wait.
  - Typed while a file is being stored, it is written to Anki without having been in the review.
  - Typed while the note is being written, it counts as saved. Its kept draft is dropped, though
    Anki never got it.
- **A request made while Anki is syncing, checking or exporting freezes Anki.** Those hold the
  collection on another thread, and the page's request waits for them on the main one. One read
  blocked Anki for as long as the operation ran. During a collection export the collection is
  closed, so a write fails as a bug instead. The modal progress dialog stops clicks but not the
  page's own timers, nor a “Check and add” that adds once Claude answers.
- **A crashed page stays blank until Anki restarts.** Opening the window again sees the same URL and
  loads nothing. Loading the page again isn't enough: Qt's bridge doesn't come back, so `pycmd`
  stays undefined. A new window had the word back in 0.3 seconds.
- **Three smaller ones:**
  - The details of a failed write include Anki's own error, which names the full path of the media
    folder, home folder included. The learner sends those details to someone else, and
    `api_response.py` says they never hold a path.
  - A key file that isn't text makes `read_key` raise. From the code, neither the editor nor the
    dialog that would replace the key can then open.
  - With “Word” moved from the top of the note type's fields, an add is refused with “Fill in the
    word before you add it.” Anki's duplicate check reads the first field too, so it would no longer
    check the word. I read that in Anki's code, and didn't try it.

## Decisions

- **Five small PRs, worst first.** They touch different code, so any one can land or be reverted
  alone.
- **The export names what a file in `web/` may be called, rather than what it may not.** Each folder
  and file starts with a letter, digit, `_` or `-`, so `..` never matches. All 23 files of today's
  build do. *Rejected: moving the key out of `user_files/`, because that is the one folder an update
  keeps.*
- **A save works from one copy of the draft, taken as it starts.** *Rejected: locking the page while
  it saves, because that takes the cursor from a learner who has gone on typing.*
- **While Anki is busy, requests wait in order.** Anki's own timers wait on the same
  `mw.progress.busy()`. Every request waits, not only those that need the collection, so an older
  draft can't land after a newer one. *Rejected: refusing with “Anki is busy”, because the learner
  could only try again.*
- **A crash closes the window, and opening it makes a new one.** *Rejected: opening it again at
  once, because a page that crashes as it loads would do so forever.*
- **Details never hold an error's own text**, as `answer_or_error` already has it. That costs words
  like “disk full”, but the error's type and lines still say which call failed.

## PR 1: Keep the Claude key out of Anki's web server

- `menus.py` exports `web/(?:[\w-][\w.-]*/)*[\w-][\w.-]*`. Its comment says why: Anki matches the
  pattern before it resolves `..`.
- A test in `tests/gui/` saves a dummy key and a draft, then fetches both from `aqt.mw.web`, as a
  card's script would. It tries `..%2f` and, for Windows, `..%5c`, and expects 404.
- A test checks that every file of the build matches the pattern, so a new file name can't break the
  editor for learners alone.

## PR 2: Never lose or slip in an edit around a save

- As a save starts, `CardEditor` hands `SaveBar` one frozen copy of the word, from `copyDraft`: its
  attachments, its fields, and what to record as held once Anki answers. An edit made meanwhile
  stays a change, so it is marked, kept as a draft and offered for the next save.
- “Next word” asks first when there is an unsaved change, with `ConfirmReplace`, as the header does.
- `stubAddon`'s `addNote`, `saveNote` and `storeMedia` may answer with a promise, so a test can type
  before the answer comes. `heldReply` already does this for Claude.
- Tests, for an add and for a save:
  - text typed while a file is stored isn't sent, and stays a change;
  - text typed while the note is written stays a change, and `keepWordInProgress` still has it;
  - an image attached meanwhile is stored by the next save;
  - “Next word” asks after an edit, keeps the edit on Cancel, and doesn't ask without one.
- `pnpm screenshots:update save`, with a case for the question.

## PR 3: Wait while Anki is busy

- `EditorWebView` queues each message, and answers the queue in order while `aqt.mw.progress.busy()`
  is false. Otherwise it tries again through `aqt.mw.progress.single_shot`, with one timer at a
  time. `stop_answering` empties the queue, so a closed window's add never reaches the next profile.
- Tests in `tests/gui/test_window.py`, between `progress.start()` and `progress.finish()`:
  - a read and an add get no answer until Anki is done, and then do;
  - of two drafts, the later one is kept;
  - an add still waiting when the window closes is never made.

## PR 4: Open a new window after the page crashes

- `EditorWebView` hears `renderProcessTerminated`, and `EditorWindow` then closes itself as
  `closeWithCallback` does. The end of a page the add-on itself is closing is ignored.
- A test keeps a word, kills the page's process by its `renderProcessPid()`, opens the window from
  the Tools menu, and finds the word. The harness's `evaluate` asks once and waits, so a page that
  can't answer hangs the test: check for the new window first.

## PR 5: Fail without naming a path or shutting the learner out

- `writes.py` loses `_failure_as_app_bug`, so `answer_or_error` words those failures like any other.
  The save bar already says what couldn't be done.
  `test_a_write_anki_fails_gives_its_error_as_details` instead raises an error that holds a path,
  and checks that the details don't.
- `read_key` answers `None` for a file it can't read or decode, and logs it, as `read_draft` does.
  The editor opens with Claude off, and the dialog takes a new key.
- `find_problem` in `setup_check.py`, which the page and `add_note` both ask, refuses a note type whose first field isn't “Word”:
  “Anki's “Hebrew” note type must have “Word” as its first field. Choose “Tools › Manage Note
  Types”, select “Hebrew” and click “Fields”. Then select “Word”, click “Reposition” and type 1.”
  The other fields may stay in any order.

## Verification

- For each PR, `pnpm lint && pnpm check && pnpm test`, then `pnpm build` and
  `just lint && just check && just test`. CI's Screenshots job for PR 2.
- Each new test fails without its fix. Check by undoing the fix once.
- In `just sandbox-anki`:
  1. Add a word with a recording and a picture, and type in Notes right after clicking “Add to
     deck”. The text is still there as an unsaved change, and “Next word” asks about it.
  2. Type a word, then choose Tools › Check Media at once. Anki's progress dialog moves, and the
     deck check answers after it.

## For me to do

- **Land PR 1 before the first GitHub Release**, so no learner ever has the open version. Only the
  dictionary has been released so far.
- **Run `just install-addon` once PR 1 lands**, since my own Anki has the same hole for as long as
  it runs the old add-on. Nothing suggests anyone read my key. Replacing it in the Console is cheap
  if I have reviewed decks from people I don't know.

## Looked at and left alone

From reading the code, ours and Anki's, except the search, which was timed.

- **Full sync, importing a collection, restoring a backup and switching profiles.** Anki closes our
  window before each, and the window answers nothing after that.
- **A broad search.** One that matched 3,000 words took about 0.05 seconds, on a busy Mac.
- **The last 0.3 seconds of typing before Anki quits** can be lost, because the draft waits for a
  pause in typing. Holding up the quit to ask the page isn't worth it.
- **A Claude request whose connection breaks** is sent again by the SDK up to twice, and each may be
  billed. That is cents, and rare, and the learner would click again anyway.
- **Undoing an add in Anki, then saving from the page**, is refused because the word is gone. Redo
  in Anki brings it back.
- **An update installed while Anki runs** pairs the new page with the old Python until a restart.
  The Python refuses what it doesn't know, and that message already says to restart Anki.
