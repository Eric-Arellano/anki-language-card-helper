# Fit Claude's examples to the learner

## Context

Claude writes every example for a beginner. The level is a constant, `LEARNER_LEVEL`, set to mine when I started, so a
classmate who knows more gets sentences that are too easy. I will outgrow it too.

Claude also doesn't know which words the learner has learned. An example is easiest to read, and reviews the most, when
the words around the new one are familiar.

### What was established

- **The level reaches two prompts.** The examples prompt uses it to keep sentences short and simple. The meanings prompt
  uses it to decide which other Hebrew words a meaning must be told apart from.
- **A deck's words are cheap to send.** My 115 words are 727 characters of Hebrew, which I estimate at about 500 tokens,
  or $0.002 a request.
- **The privacy page promises that the rest of the deck stays on the computer**, so sending any of it changes a promise.
- **The page can already read the words.** `findNotes` and `notesInfo` are both among the add-on's allowed reads.

## Decisions

### The level

- **Three levels: “Beginner (A1)”, “Elementary (A2)” and “Intermediate (B1)”.** It starts on Beginner. A class often
  says which level it teaches, and the words help a learner whose class doesn't. *Rejected: guessing it from the size of
  the deck, because a new user may know a lot of Hebrew.*
- **It is in Settings, under “Claude”, and only while Claude is on**, since nothing else uses it.
- **Anki's own config keeps it**, as it does the card types, so it follows the learner to another computer.
- **A change applies to what Claude writes next.** Examples already on cards stay as they are.

### The words the learner knows

- **Claude is always sent them when it writes examples**, and the privacy page says so. *Rejected: a checkbox in
  Settings, because it is one more thing to explain, and turning it off would only make the examples worse.*
- **Only the Hebrew of up to 150 words**, the newest that the learner has studied at least once. So the price doesn't
  grow with the deck, and a word still waiting to be learned doesn't count as known.
- **Only for examples.** `tell-same-english-words-apart.md` says why the meanings prompt isn't told, and the check has
  no use for them.
- **Claude prefers a known word where it fits, and never forces one in.** A natural sentence matters more.

## PR 1: Choose your Hebrew level

- A request in the add-on reads and sets the level, beside `card_types.py` and with the same pattern. An unknown level
  reads as Beginner.
- The level becomes part of the meanings and examples requests, in place of `LEARNER_LEVEL`. The examples prompt also
  says how long a sentence may be at each level, where it now says three to six words for everyone.
- Changing the level lets the learner ask for examples again, since the answer would differ.
- `/he/claude/` says where to choose it.
- `pnpm eval examples` runs its cases at each level, for me to read side by side. **That costs about $0.30, so ask me
  first.** At Beginner, the prompts must come out exactly as they are today, so `meanings` needs no run.
- Tests: contract cases for the new request, pytest for the config, a unit test of what each level changes in the
  prompt, and a component test of the setting. A screenshot of `settings`.

## PR 2: Examples reuse the words you know

- The page asks Anki for the words when the learner asks for examples, not before. If that fails, Claude writes without
  them.
- The new word itself is left out. The known words aren't part of what decides whether an answer still fits, so adding a
  word elsewhere never makes one out of date.
- `/he/privacy/` changes in the same PR, since it promises that Claude never gets the rest of the deck. It gains one
  sentence: “When Claude writes examples, it also gets up to 150 Hebrew words you've studied, so that the examples use
  words you know.” The promise after it becomes: “Claude never gets your pictures, your recordings, or anything else in
  your deck.” `/he/claude/` says that Claude sees only the word you're working on, and changes too. So does the top of
  `ask.ts`, which says what a request holds.
- `pnpm eval examples` gives half its cases a list of known words, and prints which of them each example uses. I read
  whether the sentences still sound natural. **About $0.10, so ask me first.** If “Score any Hebrew text against my
  deck” (#241) has landed, its matching can count the known words, conjugated ones included.
- Tests: unit tests for which words are chosen, with a new word, an unstudied one and more than 150; and that a failed
  read still asks Claude.

## Verification

- Every PR: `pnpm lint && pnpm check && pnpm test`, and CI's Screenshots job. PR 1 changes the add-on, so also
  `pnpm build`, then `just lint && just check && just test`.
- After PR 1, in `just sandbox-anki`, choose a level, switch profiles and back, and confirm that it stayed.
- After PR 2, with my key and asking first, have Claude write examples for five words of my next lesson, and see whether
  I can read them without looking anything up.
