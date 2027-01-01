# Fill in the rest of a word with one click

## Context

I add nearly every word the same way: choose the word, have Claude improve the meanings, have Claude write examples, add
a recording and a picture, have Claude check it, and read it over. Claude's three parts are three buttons in three
places, and each makes me wait before I can go on.

One button should do all of Claude's work while I find the picture and the recording. `word-sets.md` then runs the same
steps on a whole set of words.

The save bar already feels full. For a word in the deck, it has a line that names the word's cards, and `card-preview.md`
adds to the review, which opens after the bar's main button. So the bar has room for this only if it takes a button's
place rather than adding one.

### What was established

On 2026-12-31 I ran the meanings, examples and check prompts in order on 20 words from my deck, each starting from its
Wiktionary entry. It used Claude Opus 5.6 at medium effort, and cost $0.78. `pnpm eval fill` now does the same on 20
words from the fixture dictionary, and `pnpm eval fill-more` on 60 others.

- **The check found nothing in any of the 20 words.** Claude, reading the 53 examples again for this plan, saw no
  mistake that the check had missed. No fluent speaker has read them. With 20 words, problems in as many as 1 word in 7
  could still have gone unseen by chance.
- **It did find a mistake in the next word I tried**, כלב, in the app on the same day. Claude's meanings had “(derogatory)
  scoundrel, bitch”, and the check said that “bitch” is wrong for the masculine כלב, since Hebrew uses כלבה for that.
  So it is 1 word in 21, which is too few to say how often the check is worth its price.
- **In the 60 words of `fill-more`, the check found something in 3.** I haven't yet judged them:
  - להוציא has the meaning “(formal) to present”, from Wiktionary, and the example “Please present your passports.” The
    check said that this is להציג.
  - לבהל has the example “I don't want to frighten the children.” The check said that people say להבהיל, and that לבהל is
    literary.
  - פרא has the example “The kids are behaving like savages.” The check said that this is a noun, which the card's
    meaning, “wild, untamed”, doesn't give.
- **Among the 20 words of `fill`, it found “bitch” for כלב again**, and for ילדה, an example with its slang meaning that
  Israelis wouldn't say. All of these but פרא come from an uncommon sense of the word.
- **Without the check, a verb costs about $0.033 and another word $0.022.** Picture searches, which came with the meanings
  after the trial, add about $0.005 to a verb and $0.002 to another word. The check adds about half as much again, but
  only about a second to a wait of 4 to 9 seconds. The longest waits were 14 to 20 seconds.
- **For 6 of the 20 words, the card got meanings that I hadn't kept on mine**, and most of those meanings got an example
  too. חדר came with “cheder” and “ventricle” beside “room”, and ללכת with seven meanings where I have four. Every
  meaning starts on the card, unless Wiktionary's label says that it is old or rare.
- **Adding a picture makes Claude's check out of date**, although Claude is never sent one. `createNoteCheck` compares
  every field, not only those it sends. So today, checking before I add the picture means paying twice.
- **Of my deck's 115 words, 12 have a comment**, such as “אמר for past and present” on להגיד. All 115 have at least two
  examples.

## Decisions

### The button

- **It is the save bar's main button until the word has examples**, in place of “Check and add”. The bar is always in
  view, it is where the learner looks for what to do next, and Cmd+Enter already presses its main button. *Rejected: a
  button between “Grammar” and “Make your cards better”, because it would be one more button in a form that has enough,
  and it would move whenever the form changes. Rejected: a button under the word, because the learner hasn't seen the
  meanings yet.*
- **It never adds a button to the bar.** A new word has two before the review, and only one once Claude is done:

  | When | What the bar shows |
  | --- | --- |
  | The word has no examples | “Fill in the rest with Claude ~$0.02”, “Add without Claude” |
  | A required part is missing | The same two, grayed out, with what is still needed |
  | Claude is working | “Claude is writing examples…”, “Add without Claude” |
  | Claude is done | “Add”, and “Filled in by Claude. Read the card over first.” |
  | The learner then types something | “Check and add ~$0.02”, “Add without check” |

- **A saved word with no examples gets it too**, with “Save” for “Add”, even when nothing has changed. “Check only”
  waits until the word has examples.
- **It runs the meanings, then the examples and the comment at the same time.** Both need the final meanings, and the examples
  need each verb's preposition.
  *Rejected: one request for everything, because each prompt is tuned and graded by itself, and a learner can still ask
  for one part.*
- **The meanings bring their picture searches with them**, so the links beside “Images” are ready while Claude writes the
  examples. They aren't a step of their own.
- **Each part keeps its own button**, for a learner who wants only that. A step runs only when its own button would have
  something to do, so nothing the learner wrote is replaced.
- **The price is that of the steps left to run.** After a failure, a second click goes on from the step that failed.
- **The learner can go on working while it runs**, and can add the word without waiting, which stops the steps that are
  left.
- **Nothing is added by itself.** The review still opens before every add, as today.

### The check

- **Open:** whether the button ends with a check. The rest of this plan is written as if it doesn't, because a check costs
  half as much again, and removing a meaning afterward would offer to check a second time. **Decide before
  PR 2**, from the findings in the 60 words of `fill-more`. I read each one above, and count the words where the check is
  right about a mistake that I would have fixed. `pnpm eval fill-more` prints every card again:
  - **None:** leave the check out. Mistakes in more than about 1 word in 20 would then be unlikely.
  - **Three or more:** end the button with a check. That changes the table above, the prices, PR 2 and PR 4, and the
    steps that `word-sets.md` runs.
  - **One or two:** ask me, with the mistakes in front of us. If they are all of one kind, as with כלב, try fixing the
    meanings prompt first.
- **The bar offers a check only when the word holds text that the learner typed**, since that is where the mistakes are.
  Text from Wiktionary or Claude doesn't count, nor does a reading hint or a tricky form that the card helper wrote. Removing or
  reordering a meaning, deleting an example, and adding a picture or recording aren't typing. Choosing another
  preposition for a verb is, since it can be wrong.
- **A word opened from the deck counts as typed**, and so does one brought back after Anki restarts, since nothing
  records who wrote what. *Rejected: recording it, because the note has no field for it, and one unneeded offer to check
  does no harm.*

### Meanings the learner doesn't want

- **Removing a meaning also takes away the example Claude wrote for it, and adding it again brings the example
  back.** An example stays while any meaning that it shows is still on the card, and always once the learner edits it.
  - *Rejected: stopping after the meanings for the learner to choose, because every word would need a second click and a
    second wait.*
  - *Rejected for now: having Claude leave the less common meanings off the card, because it would sometimes leave out
    one that I want. Removing one is one click, and the other way round is easy to miss.*

### Comments

- **Claude fills in a comment when the word needs one**, and most words get none, as in my deck. It goes straight into
  the field, for the learner to edit or delete. It is about what a learner would get wrong without it: a more common
  word, a formal or casual twin, a second spelling, or a word that sounds the same.
- **It never repeats what the card already says**, such as brackets in a meaning, or another word with the same English,
  which the card names by itself.
- **It is a request of its own, with a “Write with Claude” button in the Comments row**, and a part of “Fill in the rest”. A
  learner often can't know that a word needs a comment, such as a more common word for it, so Claude looks every time.
  *Rejected: in the examples' answer, because a button in the Examples row would then fill in another row, and a word that
  already has examples would get a comment only with more of them. Rejected: leaving it out of “Fill in the rest”, because the
  learner would have to suspect that a word needs one.*
- **When the word needs none, the button says “✓ Nothing to add”**, and is grayed out until the word or its meanings change.
  That is the answer for about 9 in 10 words, so it must not look like a failure.

## PR 1: An example goes with its meaning

- Claude's answer says which meanings each example shows, by their number in the request. The guard drops a number that
  names none, and an example without a meaning always shows.
- The draft keeps that on the example, by the meaning's `key`, and keeps an example whose meanings are all off the card, as
  it keeps those meanings. The form hides it, and `noteToSave` leaves it out. Editing the example forgets its
  meanings. A meaning the learner typed has no `key`, so its example always shows.
- An answer still fits when the learner only removed a meaning while Claude was writing, so `isStillAsked` allows it.
- It works with “Write with Claude” as it is today, so it doesn't wait for the new button.
- **It changes the examples prompt, so run `pnpm eval examples --pay`, for about $0.10. Ask me first.** The eval also grades
  that each example names the right meanings, for cases with two or more.
- Tests: unit tests for what shows after removing, adding again, editing and deleting, and for an example that shows
  two meanings. One component test that removing a meaning hides its example.

## PR 2: Offer a check only for what the learner typed

- **Settle the open decision on the check first**, since this PR takes the check away from a word that only Wiktionary
  and Claude wrote.
- `createNoteCheck` compares only the text that Claude is sent, by `fieldTexts`, so a picture no longer makes an answer
  out of date.
- A pure function in `ai/` says whether a word holds typed text. It is given the lines that Wiktionary and Claude
  provided: each offered meaning in every wording, each example, and the comment. Anything else in `fieldTexts` is
  typed.
- `SaveBar` asks it where it now asks only whether Claude is on. With nothing typed, a new word's bar shows only “Add”.
- `/he/claude/` says when the check is offered.
- Tests: unit tests for each thing above that is typing and each that isn't. A component test each for a word with
  nothing typed, and a picture added after a check. They replace the tests in `CardEditor.check.test.ts` whose word has
  only Wiktionary's and Claude's text. Screenshots of `save`.

## PR 3: Run each of Claude's steps on a draft

- Two functions, one for the meanings and one for the examples. Each takes a draft and the word's entry, asks Claude,
  and returns the draft with the answer in it. The code comes from `improve()` in `MeaningsSection.svelte` and
  `writeExamples()` in `ExamplesRow.svelte`, which then call them.
- What Claude last answered about moves out of those components too, since the save bar needs it to know what is left to
  do.
- They stay clear of `$app/*`, so that `word-sets.md` can run them on a word that isn't open, and the script in
  `ready-made-word-sets.md` and `pnpm eval fill` can run them without a page. `fillWord` in the eval's `fill/cases.ts`
  strings the same steps together today, so it then calls these.
- Nothing the learner sees changes. The tests of the rules that move go with them.

## PR 4: “Fill in the rest with Claude” in the save bar

- A `.svelte.ts` module beside `saving.svelte.ts` holds where the fill stands: which steps are left, by
  `meaningsImprovement` and `examplesStatus`; which is running; and what failed.
- The button shows until the word has examples or a fill has finished, so deleting every example doesn't bring it back.
- While it runs, the parts' own buttons are grayed out, so that nothing is asked twice. The page doesn't scroll, and the
  focus stays where it was.
- A failure names its step: “Claude couldn't write examples.”, then the reason. What the steps before it did stays. A
  verb that is still missing a preposition stops there, and says to choose it.
- `claude-cost.ts` gains the price: about $0.04 for a verb and $0.02 for another word, or less with fewer steps left.
- In `AGENTS.md`, the rule on reaching Claude says that one click may ask more than once.
- `/he/claude/` leads with this button, and describes the others after it. “What Claude costs” and the home page say
  what a word costs, where they now count clicks. Take the showcase pictures again with `/refresh-showcase`.
- Tests: in the module, the order, each step skipped, a failure and then a second click, a meaning removed while
  Claude writes, a word changed while Claude writes, and an add that stops it. One component test from the click to
  “Add”. Screenshots of `save` for each row of the table above that looks different. A sandbox scenario queues the
  replies, which are recorded from real calls: **about $0.05, so ask me first.**

## PR 5: Claude writes a comment where one helps

- The button goes in `CommentsRow.svelte`, before the learner's own, which then says “+ Write your own”, as in
  `ExamplesRow.svelte`.
- Claude gets a prompt of its own, which answers with a comment or null. It is sent what the examples' request is, apart from
  the examples. The guard keeps one short line whose Hebrew has no niqqud.
- The step is a function on a draft, as the other two are. It runs only while the Comments field is blank, and not again once
  Claude has answered that the word needs none.
- “Fill in the rest” runs it beside the examples. If only one of the two fails, the other's answer stays, and a second click
  asks only for the one that failed.
- A new eval, `pnpm eval comment`, has my 12 words that have a comment and 20 that don't. It grades only whether there is a
  comment, and prints each one for me to read. I expect it to cost about $0.30 with `--pay`. **Ask me first.**
- The eval also measures the price, which I expect to be about $0.01. It goes on the button, and raises what “Fill in the
  rest” costs in `claude-cost.ts`, in the table above, on the site and in `word-sets.md`.
- **Open:** how many wrong comments are too many. A comment shows at every review, the button doesn't check it, and the
  trial had none. If the eval writes even one wrong comment, ask me whether to offer it with “Use this” instead of
  filling it in.
- `/he/claude/` describes the button, and gives an example.
- Tests: unit tests of the guard. In the fill's module, a comment the learner already has, an answer of none, and one of the
  two requests failing. One component test from the button to the field. Screenshots of `comments` with its buttons, and with
  “✓ Nothing to add”.

## PR 6: “Use this” on what the check finds

- Each rewrite gains “Use this”, as Claude's wording of a meaning has. Today the learner retypes it, and Hebrew is slow
  to type for a beginner. It replaces the meaning, example, reading hint or comment that the finding is about.
- Claude's answer says which meaning or example that is, by its number, since a finding now names only the field.
- A rewrite that was used is Claude's text, so by PR 2's rule it doesn't offer another check.
- **It changes the check prompt, so run `pnpm eval check --pay`, for about $0.20. Ask me first.**
- Tests: one for each kind of text it replaces, and a line changed since the check, which offers no “Use this”.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job. A PR that changes the site: `pnpm site`,
  at a phone's width too.
- After PR 4, in `pnpm sandbox`, add a word with the keyboard alone: choose it, press Cmd+Enter, paste a picture while
  Claude works, and press Cmd+Enter twice more. Then do the same at 390 pixels wide.
- After PR 4, with my key and asking first, add my next lesson's words with it. If I keep removing the same kind of
  meaning, reconsider having Claude leave those off the card.
