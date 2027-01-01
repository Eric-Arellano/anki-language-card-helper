# Upgrade our Ankis by hand

What my Anki and my partner's need beyond installing the add-on, for everything merged since release `v2026.12.30`.
Only the two of us have the old setup, so the add-on has no code for it.

Once both are done, empty the two lists and change the release above. Delete this file, and the line about it in
`AGENTS.md`, once other people use the add-on or changes like these stop.

## Mine, first

My fields and card types already have the “Tricky form” names, and my “Hebrew” preset gathers new cards by position.

1. Sync every device, so that nothing is lost in step 3.
2. Install the new add-on, and restart Anki.
3. Choose Tools › Manage Note Types, select “Hebrew”, click “Fields”, and delete “Writing hint”.
4. Add or save a word, which updates the cards. Until then, every Writing card shows an empty “Hint:”, and
   `pnpm snapshot-note-type` would bring the old templates back.
5. Sync, and choose to upload. On the phone, choose to download.
6. Export my deck, as the site's “Share your deck” page says.

## My partner's

Do these in order. If “Writing hint” is still there at the import, Anki puts my new words in a second note type, “Hebrew+”, and
updates none of the old ones.

1. Sync every device.
2. Choose Tools › Manage Note Types, select “Hebrew”, click “Fields”, and delete “Writing hint”. Leave the “Variant”
   fields and card types, which the import renames.
3. Import my deck. Under “Updates”, set both “Update notes” and “Update note types” to “Always”. With “If newer”, step 2 makes
   their copy the newer one, so nothing updates. “Always” also replaces any edit they made to a word that came from me.
4. In Tools › Manage Note Types, check that there is no “Hebrew+”, and that the fields say “Tricky form”.
5. Install the new add-on, and restart Anki.
6. In the options of the “Hebrew” deck, under “Display Order”, set “New card gather order” to “Ascending position”. Otherwise Writing
   cards can wait weeks after many words are added at once. Only a new learner gets this from the add-on.
7. Add or save a word, to check that the card helper works.
8. Sync, and choose to upload. On the phone, choose to download.
