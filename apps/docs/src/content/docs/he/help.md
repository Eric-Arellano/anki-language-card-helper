---
title: Get help
description: How to fix a problem with the card helper, update it, or report a bug.
---

## If the card helper shows a message

Most messages in the card helper say how to fix the problem. When a message links here instead, try
these steps:

1. Try again. Click the same button, or type the word again.
2. Restart Anki, then open the card helper again. The card helper keeps the word you were working on.
3. [Update the card helper](#update-the-card-helper). A newer version may already fix the problem.
4. If you still see the message, [report the problem](#report-a-problem).

## If the card helper isn't in Anki

- **Nothing happens when you double-click the file you downloaded.** In Anki, open the Tools menu, and
  click “Add-ons”. Click “Install from file…”, and choose “hebrew-card-helper.ankiaddon” in your Downloads
  folder.
- **You don't see “Hebrew card helper” at the top of Anki.** Close Anki, and open it again. If it still
  isn't there, your Anki is probably too old. [Install the newest Anki](../get-started/#install-anki).

## If the card helper can't find some of your words

You may have made a word before you [added a deck someone sent you](../sharing/#add-a-deck-someone-sent-you).
Anki then files their words apart from yours, under the name “Hebrew+”. You can still study them, but the
card helper can't find or edit them.

To fix this, move your own words to “Hebrew+”, and then give “Hebrew+” the name “Hebrew”. You'll keep your
progress. Don't move their words to “Hebrew” instead, or Anki will file apart the next words they send you.

If you use Anki on more than one device, first click “Sync” on each one.

1. In Anki, click “Browse”. Type `note:Hebrew` in the search box, and press Enter. Anki lists the cards of
   your own words.
2. Choose Edit › Select All. Then open the Notes menu, and click “Change Note Type…”.
3. At the top of the window, click the second “Hebrew”, and choose “Hebrew+”.

   ![Anki's window for changing note types. At the top, an arrow points from “Hebrew” to “Hebrew+”, which
   is chosen from an open list. “Save” is beside it.](../../../assets/help/change-note-type.png)

4. Click “Save”. If Anki warns you about a one-way sync, click “Yes”.
5. Choose Notes › Manage Note Types. Select “Hebrew”, which now has 0 notes. Click “Rename”, and enter
   “Old Hebrew”.
6. Select “Hebrew+”, click “Rename”, and enter “Hebrew”.

Open “Settings” in the card helper. Under “Anki setup”, the card helper no longer says that it can't find
your words.

If you sync Anki, click “Sync” on this computer, and choose “Upload to AnkiWeb”. On your other devices, sync
and choose “Download from AnkiWeb”.

## Update the card helper

Anki won't tell you when there's a new version of the card helper. To get the newest one, follow the steps
to [add the card helper to Anki](../get-started/#add-the-card-helper-to-anki) again. Your words, your
progress, and your Claude key will stay as they are.

If your Downloads folder has more than one “hebrew-card-helper” file, open the newest.

## Report a problem

If updating doesn't help, the card helper probably has a bug. A report helps us fix the bug for everyone.

1. In the card helper, click “Copy details” beside the message.
2. [Start a report on GitHub](https://github.com/Eric-Arellano/anki-language-card-helper/issues/new),
   the website where we fix the card helper. You need a free GitHub account.
3. Paste the details, and say what you were doing when the message appeared.

Anyone can read your report. The details say what went wrong, and they can name a folder on your
computer. Read the details before you send them, and delete anything you'd rather not share.
