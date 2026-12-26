# Cards read the word aloud, with a recording optional

## Context

Forvo often has no recording of a word, or a poor one, but every card has the pointed word. Anki
reads a field aloud with the device's own voices through a `{{tts}}` tag in a card template, and
the niqqud tells the voice exactly how to say the word. Learners will share the deck, so this has
to work on whatever device each of them reviews on, not only on my Mac.

My own templates already speak (below), and the editor's Audio box has a Listen button that says the
word as Anki will. What's left is letting a visitor to the site hear the cards they try there.

New learners get the speaking templates when their first word sets up Anki, in
`anki-setup-and-template-sync.md`.

### What was established

- **Anki desktop on a Mac lists voices with `say -v '?'`** and names each `Apple_` plus the name
  `say` prints, spaces turned into underscores. Whatever `say` lists, Anki can use, including an
  "(Enhanced)" voice once downloaded. Siri voices are limited to Apple's own apps.
- **AnkiMobile uses the iPhone's voices.** Its manual says to download an Enhanced voice in
  Settings › Accessibility › VoiceOver › Speech › Voice. `{{tts-voices:}}` on a card lists the
  names it knows them by.
- **`voices=` takes a list, and Anki uses the first one the device has.** With none of them
  installed, Anki falls back to the first voice it finds for the language. So naming a voice a
  device lacks costs nothing.
- **With no `voices=`, my Mac played the plain Carmit, not the Enhanced one.** With both
  installed, `say -v '?'` lists `Carmit (Hebrew (Israel))` twice before `Carmit (Enhanced)`, and
  Anki takes the first.
- **Anki 26.9.4 keeps the niqqud.** A throwaway collection from the starter deck rendered
  `TTSTag(field_text='לָדַעַת', lang='he_IL', …)` for a note without audio, and only the
  `[sound:]` tag for a note with audio.
- **Listening is cheap and rarely failed.** From my reviews over 526 days, when 107 of my 111
  notes had a recording:

  | Card type  | Reviews | Again on review | Median time |
  | ---------- | ------- | --------------- | ----------- |
  | Reading    | 901     | 7.0%            | 9 s         |
  | Writing    | 917     | 27.4%           | 11 s        |
  | Listening  | 422     | 6.1%            | 5 s         |

- **My iPhone lists the Enhanced Carmit first**, as `Apple_carmit_(Enhanced)`, then
  `Apple_Carmit`, both `he-IL`. So AnkiMobile's fallback already picks the Enhanced voice, whether
  or not its name matches `voices=`. Its list ends each name with a stray `:Front`, a known bug.
- **A browser on my Mac sees the same voices.** Chromium's `speechSynthesis.getVoices()` lists
  `Carmit (Enhanced)` and `Carmit`, both `he-IL` and both `localService`. So does the add-on's
  window.
- **Safari hides Carmit (Enhanced) from pages**, even once downloaded, and lists the plain Carmit
  twice. So a page there sounds worse than the cards will.
- **A browser lists no voices at first**, and fires `voiceschanged` once it has them.
- **Chrome often loses a word spoken right after `speechSynthesis.cancel()`**, and then stays silent.
  Waiting for a timeout or the cancelled word's `error` didn't fix it. Queued words all played.

## Decisions

- **Every card type speaks `Word pointed` when `Audio` is empty**, so a recording, when there is
  one, always wins: the Reading and Writing backs, and the Listening front. The variant backs
  always speak their answer, which never has a recording. *Rejected: `Answer pointed`, because a
  noun's holds the agreeing טוב too.*
- **A verb speaks its `Answer pointed`**, the infinitive and then the past, as its two recordings
  play.
- **Every word gets a Listening card.** Which words had one used to depend on whether Forvo had a
  recording, which is arbitrary, and the card costs little. *Rejected: Listening for recordings
  only, because the computer voice turned out good, thanks to the niqqud.*
- **`voices=Apple_Carmit_(Enhanced)` on every `tts` tag.** A device without it falls back to its
  first Hebrew voice, as with no list at all, so naming it costs other learners nothing.
- **Recordings are optional, and the docs lead with the computer voice.** Forvo stays, because
  attaching a download takes no effort.
- **A verb's two recordings stay as they are.** With the word's recording but not the past's,
  the past goes unspoken; that is rare enough to leave.
- **A page speaks only with a voice on the device**, one with `localService` set, since a server
  synthesizes some browsers' voices, like Chrome's "Google" ones. With no such Hebrew voice, there
  is no button. `pickHebrewVoice` in `apps/editor/src/lib/hebrew-voice.ts` picks the voice.
- **A press while the voice speaks does nothing**, rather than start over, because of Chrome's
  `cancel()`. The icon pulses from the press, since a voice can take a second to load.
- *Rejected: telling the learner that a plain Carmit has a better version, because Safari would say
  so forever, and the site's `/voice/` page covers it.*
- *Rejected: generating an MP3 with `say` in the app, because only a Mac has `say`, and learners
  may be on Windows.*

## PR 1: The site's cards speak

- On the home page's cards to try, the play buttons say the word, in the visitor's own Hebrew voice,
  as Anki would. `AnkiCard.astro` hides them until then. They are in the cards already, since Anki
  renders them.
- A press plays, and nothing plays by itself.
- The same voice as the editor's `ListenButton.svelte`, from the same `pickHebrewVoice`, since the site
  loads nothing from another host. With no such voice, the buttons stay hidden. Both apps then use
  the function, so it moves to a package.
- `pnpm showcase` saves what each button says, `Word pointed`, or a verb's `Answer pointed`, with the
  cards in `try-cards.json`.
- **Open:** how a phone's browser writes the voice's language. `pickHebrewVoice` matches `he` and
  `he-IL`, all that a computer's browser was seen to list, but Android may write `he_IL` or `iw`.
- **Open:** whether to add the Listening card to the ones a visitor tries, once it can be heard. A
  visitor with no Hebrew voice would have to not be offered it.

## Verification

- `pnpm lint && pnpm check && pnpm test`.
- The site's cards speak in Chrome and Safari on my Mac, and in Safari on my iPhone. Their buttons
  are absent with no local Hebrew voice.

## Open

- **Open:** AnkiDroid and Windows aren't named in `voices=`, so they use their first Hebrew voice.
  Windows has only one, Asaf. On Android 14 and older, AnkiDroid finds no voice for `he_IL` before
  its 2.26 release ([ankidroid/Anki-Android#23162](https://github.com/ankidroid/Anki-Android/pull/23162)),
  so drop that line from the site's `/voice/` page once 2.26 is out. Check both once a learner
  reviews there.
