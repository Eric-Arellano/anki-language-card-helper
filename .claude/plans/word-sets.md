# Add words in sets

## Context

After a lesson or a textbook section I have a dozen words to add. Today each one starts from an empty form, and nothing
remembers the rest. At other times I want a topic, such as colors, and have no list at all.

A set holds the words until they are in the deck. The learner types them, in English or Hebrew, or has Claude suggest
them for a topic. Each word then opens in the form, already looked up, and the learner finishes it and adds it. With
Claude on, one button first does everything that Claude can for the whole set, which leaves the pictures and recordings.

A typed set needs no AI, so it comes first, and I want it for my textbook. Claude's parts build on it.

`ready-made-word-sets.md` adds sets that ship with their cards made, such as animals. They share this plan's tab and list,
and come after the first PRs here.

### What was established

I looked up about 125 beginner words in Hebrew, from eleven topics such as animals, jobs and clothes, as the editor does.
On 2026-12-28 I also looked up 216 in English.

- **Most typed words need a choice, and only the learner knows which.** In Hebrew, 33 of the 125 had one entry and
  nothing to choose. In English, 33 of the 216 had one match, counting those whose definition only mentions the word.
- **For a topic, most ambiguity needs no one's decision.** A “dog” isn't the name Caleb, though both are כלב. The app's
  conventions settle more: “shoes” becomes נעל, with its plural among the forms.
- **What's left in a topic is of many kinds**, and no list of them will be complete:

  | What isn't settled | For example |
  | --- | --- |
  | What belongs in the set | Does “family” include in-laws? |
  | Which of several everyday words | “Chicken” is עוף or תרנגול. |
  | One word or two | מוֹרֶה and מוֹרָה, a man and a woman who teach, are spelled the same. 34 of the words had an entry with a feminine. |
  | Which form is the word | Numbers have a masculine and a feminine, and counting uses the feminine. |
  | Where the app files it | All 13 countries came out as Other, which never quizzes gender. |
  | A word with two meanings | אחות is “sister” in one set and “nurse” in another. |

- **A line with both languages usually settles the entry.** On 2026-12-31 I looked up my deck's 115 words again, each with one
  English word from its card, as a textbook's list would give. 62 have several entries in Hebrew, and the English left one
  for 55 of them. 53 of those are the entry I kept. A textbook's wording will match less often, since some of mine came from
  Wiktionary.
- **Only four parts of a word need me.** Of my 115 words, 105 match an entry by niqqud and part of speech. 104 of those keep the
  gender, binyan and root that Wiktionary fills in, but 91 have other meanings than it does. Nearly all 115 have a picture, a
  recording and an example.
- **A picked entry nearly always fills in every part that a word needs**: 2,869 of 3,000 entries did. Most of the others
  are verbs whose infinitive Wiktionary gives only with niqqud.
- **Claude's steps cost about $0.05 for a verb, and less for another word**, by the measurements in `claude-cost.ts`.
  A 12-word set is at most about $0.60.
- **The check is never sent images or recordings, but adding one still makes it run again.** `createNoteCheck` compares
  every field, not only the ones it sends.
- **A dictionary entry has no lasting ID.** Its `id` is its row in the index, which changes with each new dictionary. Its
  title, niqqud, part of speech and first definition together name one entry, with no two alike.
- **A note's fields are enough to open a word in the form.** `draftFromNote` turns them back into a draft, and
  `noteToSave` gives them. But while a required part is missing they hold nothing, not even the word.
- **The pass-through already carries such requests.** It allows any answer schema, but only one user message, no tools,
  and at most 16,000 tokens back.

## Decisions

### A set

- **Words are added one at a time, from the form.** 96% of my words have an image and 95% a recording, and only the form
  adds those. *Rejected: a button that adds them all, because mistakes are easier to miss.*
- **Several sets can be unfinished at once.** Each has a name, such as “Lesson 7”. A topic names its own set, and a set
  left unnamed goes by its first words. It stays until the learner removes it, which asks first if any word isn't added.
  *Rejected: one running list, because a lesson's words and a topic's would mix.*
- **The learner types one word per line, in either language or in both**, so a textbook's list can be pasted. More can be
  added later.
- **With both, such as “ספר book”, the Hebrew finds the entries and the English picks one**, when only one entry shares that
  meaning, by `sharedSenses`. Only that meaning then starts checked, and the others stay in the form to add. The
  row shows what was picked, and the learner can change it. Where the English fits no entry or several, the row asks.
- **The learner picks each typed word's entry in the list.** It is free, works without Claude, and comes just after they
  met the word. A word with only one match is already picked, and the learner can change it.
  *Rejected: Claude picking, because every typed set would then cost money and a wait. Rejected: picking in the form,
  because Claude couldn't fill in a word before it opened.*
- **A row links to Forvo until its word is added**, once for each recording the word takes. So the learner can download a whole
  lesson's recordings in one go. Each attaches itself when its word opens, as one does today, because the card helper looks
  in Downloads for the word's spelling.
- **A row with every required part unfolds to show the word's cards**, as in a ready-made set, with the tabs and frames of
  `card-preview.md`. This lets the learner read through what Claude filled in before opening each word.
- **A choice can wait.** A word without a pick, or that Wiktionary lacks, opens in the form as if it had been typed there.
- **A word already in the deck says so**, and opens that word instead. Claude's steps skip it.
- *Rejected: a page to browse every word, because Anki's Browse does that, and typing a word already opens it.*

### One button for all of Claude's steps

- **“Fill in the rest with Claude” runs them in order**: the meanings, the examples, then the check.
  Each uses what came before, since the examples follow the meanings, and the check reads everything.
- **It is in the form too, for one word**, between “Grammar” and “Make your cards better”. The learner has seen the
  meanings by then, and can uncheck one before Claude writes an example for it. An example for a meaning unchecked later
  is theirs to delete.
- **Each part keeps its own button**, for a learner who wants only that.
- **A step runs only when its own button would have something to do.** So nothing the learner wrote is replaced, and a
  second click after a failure goes on from there without paying again.
- **For a set, it fills in every word that has all its required parts**, and shows the cost first. Any other word says
  what it needs. Once the learner fills that in, the form's button does the rest.
- **The check's answer waits with the word**, and shows when it opens. Adding a picture or a recording doesn't make the
  check run again, but changing any text does, as today.
- **The learner picks every picture.** *Rejected: searching Google Images for them, because its robots.txt disallows it;
  Image Playground, because macOS 27 no longer lets a program ask for an image; and emoji or Wikipedia's lead photo,
  because I'd rather choose.* Forvo stays by hand too, since it refuses automated requests.

### A topic

- **Claude only answers questions, and the app does the work.** Claude returns words and choices in a fixed shape. The app
  looks words up and shows the list. *Rejected: a Claude Code skill or any other agent, because it could reach the rest of
  the computer, only I could use it, and it does nothing here that the app can't.*
- **Niqqud never comes from Claude.** Claude picks a Wiktionary entry or form by its number, and the app copies the
  pointed text. A variant that is a phrase is several such picks.
- **The words land in the same list as typed ones.** Claude is told the words the learner typed, so that it doesn't
  repeat them, and it never changes them.
- **The deck isn't sent to Claude.** The app itself marks a word that is already there.
- **Each call holds everything Claude needs, in one message**: the topic, the list so far with Wiktionary's numbered
  entries, what the learner removed, and their answers. So the pass-through's rules don't change, and a set can go on
  after a restart. *Rejected: sending the conversation back each time, because it grows with each turn and says less
  clearly what the list now is.*
- **One click runs up to three calls**, with lookups in between:
  1. Claude lists the words.
  2. Given their entries, Claude settles each word: its entry, which of its definitions the topic means, and any variant.
     It may name more words to look up, such as another spelling, or the noun in a variant's phrase.
  3. If it named any, Claude settles those too.

  *Rejected: giving Claude a lookup tool, because it would loosen the pass-through, and what a click costs would have no
  limit.*
- **Claude asks when the answer changes the cards and Wiktionary doesn't settle it**, and only about what is in the list
  or a pattern across it. The prompt gives that test, with a few varied examples rather than a rule for each kind of word.
  A rule goes in only once an eval shows Claude getting that pattern wrong.
- **Every question has the same shape, so one component shows them all**: the question, the words it is about, two to
  four choices, one of them recommended, and “Something else” to type an answer. A kind of question I haven't thought of
  then needs no new code.
- **The list already follows the recommended answers.** A learner who agrees goes straight on. Changing an answer offers
  “Update the list”, which is another round. *Rejected: asking before showing a list, because a beginner can judge “עוף or
  תרנגול?” better beside the words.*
- **A box under the list takes any other change**, such as “simpler words”. It is a round too, so there is no separate
  chat.
- **A word that Claude can't settle is left to the learner**, who picks in its row, as for a typed word.

### Where it lives

- **The card helper's top bar gains two tabs at its start, “Word” and “Word sets”.** A set outlives any one word, so it
  needs a place of its own. The open tab is underlined, as “Settings” is in `TopBar.svelte`. The tabs, “Guide” and
  “Settings” fit on one line in a 390-pixel window, so each label is a word or two.
  - *Rejected: the tabs as a filled switch, because it draws more attention away from the word.*
  - *Rejected: a route for each screen, because the window refuses to load any URL but the editor's.*
  - *Rejected: a button on the “New word” screen, because it is out of reach once a word is started.*
  - *Rejected: a home screen to choose from, because it adds a click before every word.*
  - *Rejected: a window of its own, because the two would have to keep in step.*
- **Both tabs always show**, whether or not Claude is on, and even before the learner's first word. The learner's own sets come
  first in “Word sets”, and the ready-made ones under them.
- **A set's word opens in the “Word” tab**, so there is only ever one form and one word in progress. A line above the word
  names the set and how far along it is, and links back to it. Opening a word while another is unfinished asks first, as
  “Start a new word” does.
  - *Rejected: a form inside the “Word sets” tab, because it would need a second word in progress.*
  - *Rejected: the list in a column beside the word, because the form uses nearly the whole window.*
  - **Open:** whether today's form is the best place to finish a set's words. See “Open” below.

### Order

- **PR 1 and PR 2 come before anything in `ready-made-word-sets.md`**, so that I can start on my textbook.
- **PR 5 and PR 6 need only PR 2**, so topics can come before PR 3 and PR 4. A ready-made set may cover the topic a learner
  wants, so see which topics are still missed before building them.

## What the learner sees

1. **The “Word sets” tab** has a box to type words in, a name for them, and each unfinished set, with how many of its
   words are left. With Claude on, it also offers to suggest words for a topic. The ready-made sets are at the bottom.
2. **A set's list** has a row for each word: what was typed, the Hebrew and its meaning, or the choices to pick from.
   Claude's questions, if any, are at the top. Under the list are the box for more words and Claude's button.
3. **Each row then says how far along the word is**: whether it needs a choice, is being filled in, is ready, or was added.
   “Open” shows it in the “Word” tab.
4. **Once a word is added, “Next word” opens the set's next one.** “Start a new word” leaves the set for a word of the
   learner's own.

## PR 1: The add-on keeps the sets

- Requests that read the sets, keep one and remove one, in the add-on's private folder and per profile, beside the word in
  progress. What a set holds is the page's business, as a draft's contents are.
- The page gives a set a format number of its own, which changes only when an older set could no longer be read. *Rejected:
  dropping sets when the add-on updates, as the word in progress is, because a learner would lose a whole lesson's words.*
- The word in progress also says which set it came from.

## PR 2: Make a set by typing its words

- The two tabs, the list, picking in a row, “Open” and “Next word”. The tab that is hidden stays mounted, as with
  Settings, and the hidden form hears nothing on the whole window (`keepFromHiddenEditor` in `+page.svelte`).
- One function splits a line into its Hebrew and its English, whatever stands between them, such as a tab, a dash or an equals
  sign. Another picks the entry. Both are pure, in `packages/card`, since `ready-made-word-sets.md` reads its lists with them.
- The links to Forvo in each row.
- A pick is kept by what names its entry, above. If a new dictionary no longer has it, the row asks again.
- `/he/adding-words/` says how to add several words, and `/he/privacy/` that the card helper keeps them on the computer.
- Tests: unit tests for splitting a line and for picking by its English, with one match, several and none. Component tests for
  English, Hebrew and both in one list, a word already in the deck, a pick whose entry is
  gone, an unfinished word in the way, and a set that goes on after a restart. Screenshots of a new `word-sets` spec, and
  of `header`.

## PR 3: Fill in the rest with Claude, in the form

- A function runs the steps on a draft and returns it after each one, so that PR 4 can run it on a word that isn't open.
  It decides what to skip with the same functions that show each part's button, such as `meaningsImprovement` and
  `examplesSuggestion`. It stays clear of `$app/*`, so that the script in `ready-made-word-sets.md` can run it too.
- `createNoteCheck` compares only the text that Claude is sent, by `fieldTexts`, so a picture no longer makes an answer
  out of date. The form's button and the save bar share one check.
- The button names the step under way. A step that fails says so there, and the ones before it stay.
- In `AGENTS.md`, the rule on reaching Claude says that one click may make several calls. `/he/claude/` names the button
  and its cost, which `claude-cost.ts` gains. Measure it. **That costs money, so ask me
  first.**
- Tests: the order, each step skipped, a failure and then a second click, a meaning changed while Claude answers, and a
  picture added after the check. Screenshots of the button at rest, working and failed.

## PR 4: Fill in a whole set with Claude

- The button under the list, with the number of words and the cost. A few words run at once, and leaving the list doesn't
  stop them. A word that fails says so, and can be tried again.
- Each filled-in word is kept as its note's fields, with the check's answer. *Rejected: keeping drafts, because an update
  of the add-on drops them, and here that would lose work the learner paid for.*
- A filled-in row unfolds to its cards, once `card-preview.md` has landed.
- Opening one uses `draftFromNote`, then picks its entry again as for a word being edited. That fills only blanks, and
  offers the definitions left out.
- Work that Anki interrupted waits for a click, since it costs money.
- Removing a set asks first if Claude has filled in a word that isn't added. `/he/privacy/` says what is sent.
- Tests: a word that lacks a required part, one that fails, one opened while others run, and a restart halfway.

## PR 5: Claude settles a topic's words

The prompt, the answer's schema, the guards on it and the rounds, with no UI yet.

- The guards drop a pick that names no entry, any niqqud Claude wrote, and a word that is already listed.
- `pnpm eval sets` has cases of three kinds, since asking too much is as bad as asking too little:
  - sets with something to ask, one for each row of the table above;
  - plain sets, such as food, colors and everyday verbs, where any question is a mistake;
  - a changed answer, and a typed change, which must leave the rest of the list alone.
- The eval also measures what a round costs, for the buttons to show, and how many words fit in one. **It costs money, so
  ask me first.**

## PR 6: Suggest words for a topic

- The box for a topic, Claude's questions above the list, “Update the list”, and the box for changes. All of it shows only
  while Claude is on.
- The set also keeps its topic, the questions and answers, and the words the learner removed.
- `/he/claude/` and `/he/privacy/` say what a topic sends.
- Screenshot tests need recorded replies, which cost a few calls. Ask first.

## PR 7: The site shows a set

The home page says what a set is, with a picture from `pnpm showcase`, and that it works without Claude.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job. PR 1 changes the add-on, and PR 6 the
  scenarios, so also `pnpm build`, then `just lint && just check && just test`.
- Each PR that changes the site: `pnpm site`, at a phone's width too.
- After PR 2, in `pnpm sandbox no-claude-key`, type a set of ten words, half in English, and add two.
- After PR 2, use it for my next lesson before building the rest. If picking entries in the list feels like extra work,
  change that first.
- In `just sandbox-anki`, choose File → Switch Profile halfway through a set, open the profile again, and confirm it is all
  there.
- With my key, asking first, fill in a real set. Then add a picture to one word, and confirm that “Check and add” makes no
  request.
- With my key, asking first, make a set for each kind in the table and two plain ones. Confirm that the questions are ones
  I'd want, and that a plain set has none.

## Open

- **Open:** where the learner finishes a set's words. For now it is the whole form, one word at a time. I plan to redesign the
  form in a plan of its own, so settle this there. What to weigh:
  - The form as it is needs nothing new. But the learner scrolls past the grammar on every word, which almost never needs a
    change.
  - A shorter form could fold the grammar into one line once an entry fills it in. That leaves the four parts above, with the
    word's cards under them, and helps a word that isn't in a set too.
  - A row in the list could unfold to those four parts, so the learner never leaves the set. But that is a second form to keep
    in step with the first, and a set would then hold several unfinished words with their pictures.
  - If the form changes before PR 3, “Fill in the rest with Claude” goes wherever the four parts are.
- **Open:** whether new Writing cards should come up along with the others. The presets that `set_up.py` makes leave Anki's
  “New card gather order” on “Deck”, so no new Writing card comes up while enough new Reading and Listening cards wait. In
  simulations on 2026-12-31, the first Writing card of a 40-word set came up on day 17, and the last on day 56. With
  “Ascending position”, which my own “Hebrew” preset has, they came up from day 2 to day 41, and the last word was first seen
  on day 19 instead of day 15. “Ascending position” looks better for new learners,
  since a word is only half learned until they can write it. It would be a small PR in `deck_options.py`, and
  `study_time.py` would need its minutes measured again. A preset that a learner already has stays as it is.
- **Open:** whether to remember a learner's answers for their next topic. Wait to see whether the same questions come back.
