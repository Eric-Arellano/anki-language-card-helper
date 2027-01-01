---
paths:
  - "apps/editor/src/**"
  - "apps/docs/src/**"
  - "apps/addon/src/hebrew_editor/**"
  - "packages/card/src/checks/**"
  - "packages/card/src/input-names.ts"
  - "packages/anki/src/note-type.ts"
---

# Writing for learners

The editor is for a classmate in a Hebrew class who may never have used Anki, and who will make
their hundredth card with the same screen as their first. Every message, label and piece of help
follows these rules, and so does every page of the site.

## Sentences

- **Write for the classmate.** Use no word someone new to Anki wouldn't know, unless the message
  teaches it: not AnkiConnect, `mod`, a route, a status code, a file path or an environment
  variable. Hebrew-learning terms such as niqqud, binyan and root are fine, since a class uses
  them.
- **Write plain sentences.** One idea per sentence, in the active voice, with a named subject:
  you, Claude, Anki or Wiktionary. Lead with the point. Avoid chains of commas, stacked colons and
  clauses tacked on at the end. Start a new sentence rather than join two ideas with a comma, and use
  the Oxford comma in a list. Read it aloud, and if you would say it differently, write that. A
  label or a status may be a fragment, like "Not in the deck yet.", but an instruction may not.
- **Use "will" for what happens after the learner does something, or doesn't**: "If you add only one
  recording, your cards will play only that form." Keep the present tense for what is always true:
  "Forvo lets you download a recording only when you're signed in."
- **Name what a pronoun points at.** A message is read alone, so "it", "this" and "that" open
  no message and never stand for something only the screen shows. Name the word, the field or
  the button instead: "Wiktionary has no entry for כלב", not "Wiktionary doesn't have it".

## Names

Give each thing one name, the same everywhere:

- **A control** goes by its exact label in curly quotes, so a label never reads as part of the
  sentence: The “Improve with Claude” button fills in each preposition. Quote a deck, field or menu
  named in Anki the same way.
- **A word** is what the learner makes, even a phrase, and **a card** is what Anki quizzes them on.
  "Note" never appears, since a newcomer doesn't know a note makes several cards, and calling the
  note a card would mislead a power user. What the learner writes about a word is **a comment**.
- **Wiktionary** is the dictionary, the name on its link.
- **The card helper** is the app, the name on its tab, since Anki has editors of its own. "Editor"
  is the code's name only.

## What to say, and when

- **Say what happened, then what to do.** A message that leaves the learner stuck names the next
  step. An error the learner can do nothing about is the app's bug. It says to try again and then
  restart Anki, and offers Copy details and a link to the site's help page, which says how to report
  the bug.
- **Say each state once, where it applies**: app-wide state in the header, a field's state at the
  field.
- **Stay quiet when things are fine.** A normal state takes little room or none. A message earns
  its room by changing what the learner does next, and text on every card must still be worth
  reading on the hundredth. So the editor has no tour, tips or checklist.
- **Guidance is a one-line summary, with the rest folded under it**, for everyone, every time.
  `Guidance.svelte` is the pattern. The summary is enough on its own to fill the field, and the
  fold doesn't repeat it. A field whose label already says enough gets no guidance. Only guidance
  folds. The examples show theirs only to a learner who opens them to write, since examples that Claude
  or the learner already wrote need no help.
- **The grammar that Wiktionary filled in shows as text, not fields**, each value under its label, because a
  learner rarely changes it. “Edit” opens the fields. The text names a blank that most words of its kind fill.
  The fields open by themselves when they need the learner. Where Wiktionary lists several of a form, the word
  waits until the learner chooses one, or “Neither”.
- **A field that most words leave blank waits behind a button**, whose label says what the field adds:
  “+ Add a comment to show with the answer”. The field shows once it holds text, whoever wrote it, or
  once the word needs it. Images and recordings always show, because they do the most for a card and an
  image needs a place to paste. Examples wait, though most words have them, because the button that opens
  them can also have Claude write them.
  Tricky forms and the Reading hint have no button, because the app knows which words need them, and shows them only for
  those.
  *Rejected: a short label with an info icon, because a newcomer doesn't know to look there.*
- **Having no Claude key is normal, so the editor stays quiet about it.** Only Settings says what Claude
  would do for a word and roughly what it costs. The header speaks up once a key stops working, since
  Claude's buttons disappear. Where Claude's button would be, a learner without Claude gets a link to a
  site that helps, such as “Sentences on Tatoeba”. With Claude, that link folds into the field's help.
