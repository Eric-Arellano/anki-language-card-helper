# The `Hebrew` note type's templates

The other files here are byte-exact copies of the card templates and Styling in my Anki, written
by `pnpm snapshot-note-type` (`../note-type-snapshot.ts`). Edit them in Anki, then snapshot. This
README is the one file the snapshot leaves alone, so it holds the decisions the templates can't
carry as comments.

- **A card speaks `Word pointed` when `Audio` is empty**: the Reading and Writing backs and the
  Listening front. A recording, when there is one, always wins. The niqqud tells the voice how to
  say the word. It can also mislead it: Carmit, plain or Enhanced, leaves out the ח of חָתוּל, which
  it says without niqqud. That is rare enough that a recording is the way round it. *Rejected: speaking `Answer pointed`, because a noun's also holds the agreeing
  טוב.*
- **A verb speaks `Answer pointed` instead**, its infinitive and then its past, as its two
  recordings play. `Binyan` tells a verb, since only a verb has one. The two run together, since no
  field holds the past alone. With `Answer pointed` blank, a verb speaks `Word pointed` too.
- **On a back, the pictures come after the answer and its forms**, so they never push the answer off
  a phone's screen. The backs of Writing and of a tricky form therefore repeat their front's fields
  rather than show `{{FrontSide}}`, which also drops the line that says what to do.
- **A back falls back to `Word pointed` when `Answer pointed` is blank**, as in a word typed in Anki
  rather than the card helper. Without that, the card would show no Hebrew answer.
- **A word may have no niqqud**, like slang that Wiktionary lacks. The Reading and Writing backs then
  show `Answer`, which the Listening back shows anyway, and a tricky form's back names `Word`. With no
  recording either, a back has no play button, and Anki makes no Listening card. *Rejected: speaking
  `Word`, because the voice would guess the vowels.*
- **A noun keeps its טוב on every back**, so each review repeats the gender in a real phrase.
  *Rejected: the word alone on the Reading and Listening backs, to match an English that says only
  “table”.*
- **Only a noun of both genders names its gender in words**, as “either masculine or feminine”. The
  card shows and accepts only the masculine טוב for it, which would otherwise look like the whole
  answer. *Rejected: “also feminine”, because most learners don't know a noun can be both.*
  *Rejected: “masculine” or “feminine” on every noun, because its טוב and its color already say so.*
- **Every Writing front says what to type**, from the Styling's `.what-to-type`. *Rejected: an
  example, like כלב טוב, because it gives away the answer on that word's own card. Rejected: naming
  טוב or טובה, because a noun that is only plural takes neither.*
- **A Reading or Listening front doesn't say what to do**, because it always asks for the English.
  *Rejected: “Recall the English”, because it helps once and then sits on every card. The site's page
  on studying says it instead.*
- **The Reading hint shows only on the Reading card**, whose back repeats it with its front. On the
  other backs the answer already says which word it is. Its `<bdi>` names no language, because a hint
  can be in Hebrew or English.
- **A tricky form's back always speaks its answer**, since a tricky form never has a recording.
- **The play button sits inside the pointed answer's line** on every back, so it reads as that
  word's sound, and the Styling sizes it there. The Listening front wraps its button in
  `.listening-prompt`, which makes it large, since it is that card's one control.
- **A tricky form's back names the word it is a form of**, from `Word pointed`, since the tricky form's
  answer alone doesn't say which card it belongs with. Its color shows a noun's gender. A verb shows
  `Answer pointed`, its infinitive and past. *Rejected: `Answer pointed` for a noun too, because כַּלְבָּה
  is a form of כֶּלֶב, not of כֶּלֶב טוֹב.*
- **A tricky form's back says why a plural's ending misleads**, as in “The noun is masculine, but its
  plural ends in ־וֹת.” The Styling works it out from the answer and `Gender`, so nothing is stored,
  and cards already in a deck get the line. It says nothing where it can't tell, such as for a noun of
  both genders. *Rejected: writing the reason into the answer, because the computer voice would read it
  aloud. Rejected: a new field, because it needs a full sync.*
- **It also says how a feminine sounds different**, as in “The first vowel changes from כֶּלֶב.” Without the line,
  the learner has to spot the difference in the niqqud. The Styling only looks for certain vowels in each word, where
  `changedFeminine` compares the two, so it says nothing for דֹּב → דֻּבָּה. Its rule was checked against every noun
  and adjective in Wiktionary, so check it again after changing it.
- **Only a verb's tricky form lists `Forms`**, so that “I will go” also shows “he will go”. A noun's
  would mostly repeat the answer.
- **A tricky form's front says which words it isn't a form of**, from `Meanings`, which names the deck's other
  words, so the line stays right when a save changes them. It names those of every meaning, even when its
  prompt is about one. The template hides the field itself, so a Styling that someone edited doesn't show
  the English there. *Rejected: “also” on the back, as the other backs say, because the names aren't in the
  form that the card teaches. Rejected: writing the names into the prompt, because each later word with
  the same English would have to change the prompt too.*
- **A class names the field it shows or its role on the card.** Gender and part of speech are
  `data-` attributes, as the binyan is. `prep`, `no-prep`, `no-hint`, `other-words`, `plain` and `sep`
  are the exceptions: the app writes them into `Meanings`, `Reading hint` and `Examples`, so renaming
  them would need every note rewritten. `.notes` shows `Comments`, a field that was once named “Notes”.
- **Every `tts` tag names `voices=Apple_Carmit_(Enhanced)`.** Anki takes the first voice listed
  that the device has, and otherwise its first Hebrew voice, so naming a voice another learner
  lacks costs them nothing. Without the name, my Mac picks the plain Carmit. **Open:** no voice of
  Windows or AnkiDroid is named, so check which one speaks once a learner reviews there.
