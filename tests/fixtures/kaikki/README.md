# Dictionary fixtures

`hebrew.jsonl` is 123 lines copied unchanged, in their original order, from kaikki.org's
[Hebrew extract](https://kaikki.org/dictionary/Hebrew/) of English Wiktionary
(`kaikki.org-dictionary-Hebrew.jsonl`, extracted on 2026-10-25 from the 2026-10-01 dump). Because it
has the real file's format, the index can be built from it as if it were the real file.

It holds every entry with these titles, except where a word is given:

- ספר: homographs across nouns and verbs, with defective spellings among them.
- פרה: a noun, “cow”, and a verb, “to be fruitful”, pointed alike. פרא: “wild ass”, whose
  alternative spelling פֶּרֶה is spelled פרה too. תדיר: an adjective and an adverb, pointed alike,
  under one etymology. חום (only חֹם, “heat”): an alternative spelling that only leaves out a ו.
- אוכל, אכל: a noun, “food”, spelled like the present of a verb, “to eat”, and their form entries.
- אב, שנה, עיר and ערים, שולחן and שולחנות, עין and עיניים (only עַיִן, “eye”): irregular plurals
  and a dual, each with the form-of entry for that plural where Wiktionary has one.
- כנף: a noun with both a plural and a dual.
- שלחן: the defective spelling of שולחן, which points back to it.
- דיבר, לדבר, דבר: a verb, its infinitive, and the defective spellings and imperative that share
  a title with the noun דָּבָר.
- דובר (only דֻּבַּר, “to be spoken”): a pu'al, which has no infinitive.
- חיכה, השתמש: verbs whose glosses name a governing preposition.
- כלב (only כֶּלֶב, “dog”), דלת (only דֶּלֶת, “door”): regular plurals.
- חתול (only חָתוּל, “cat”), כלבה, חתולה: feminine counterparts whose plural is only on the
  feminine's own entry, and a homograph of חתולה that doesn't point back at חָתוּל.
- ים and ־ים: a noun, “sea”, spelled like a plural ending.
- מים: a noun that is only plural. רוח (only רוּחַ, “wind”): a noun of both genders.
- הלך (only the verb הָלַךְ): five definitions, one a proscribed use.
- אמר (only the verb אָמַר): infinitives named by the head template rather than the conjugation.
- לקח (only the verb לָקַח): eight definitions, the longest list a learner chooses from here.
- ישב (only the verb יָשַׁב): two definitions that Claude combines.
- חדר (only the verb חָדַר): two infinitives.
- נשר (only the verb נָשַׁר): one pointed infinitive given two unpointed spellings. גווע: a head
  template naming biblical infinitives without ל.
- למד (only the verb לָמַד): a conjugation table where the past starts with ל, as the
  infinitive does.
- פורץ (only the verb): a verb form that only its `head` template marks as one.
- טייל: an infinitive whose link drops a doubled letter, to `לטיל`.
- ניגש: conjugation cells that hold two spellings, like `ייגש \ יִגַּשׁ`.
- שמים: a canonical form without niqqud. הרשאה: a canonical form wrapped in a direction control.
- כדור רגל, בדרך כלל: canonical forms that wiktextract split at a maqaf and after a prefix. רקד: one
  followed by a stray `.`. כאב ראש: a plural split inside a word. בינתיים: a head that gives the
  title and then its pointing, as `בינתיים \ בֵּינְתַיִם`.
- לדעת: an infinitive filed as a verb of its own. נשאר: an infinitive whose link, `להשאר`, leaves
  out the י of `להישאר`.
- חירשות: a root category with a sense label. רמקול: a blend, with two roots.
- הוציא, נולד: verbs whose conjugation stem isn't their root, against a `he-rootbox` and a root
  category. טלגרף: a stem split across arguments. התעלם: a stem that doesn't write a final letter.
  קעקע: a stem that is the root, against a category that isn't.
- אדרבא: senses with glosses beside an alt-of sense.
- חוץ מ־: a preposition whose title ends in a maqaf.
- גדול (only the adjective): an adjective whose forms are generated from a stem. אחר (only the
  adjective): an irregular feminine. ישראלי (only the adjective): two masculine plurals.
- פנה (only the verb פָּנָה), פינה (only the verb פִּנָּה): two verbs whose infinitives share a
  spelling, `לפנות`, that titles no entry.
- שאל (only the verb שָׁאַל) and שאלה, ילד (only the verb יָלַד) and ילדה: a verb whose past for “she” is
  spelled like a noun. צר (only the verb צָר) and צרה: one pointed like the noun too. ביהל and בהלה:
  one spelled like the noun only without its י. בוש (only the verb בֹּשׁ) and בושה: a title with a ו
  that the past for “he” lacks and the past for “she” keeps.
- אחות, דוקטור and רופא (only the noun), גן (only גַּן, “garden”) and גינה (only גִּנָּה, “garden”), ידע
  (only the verb יָדַע), נעל (only נַעַל, “shoe”), שן, אמא, קשה, צרפת: words to find by their English. Theirs
  is a later sense, part of a longer one, a rare sense, a name, or an aside. יש (only the adverb יֵשׁ): the word for
  “have”, though none of its definitions says “to have”. א־כ־ל: a root, whose definition gives “food” as a word's does.
- רכב: a noun, “car”, for the site's words that share an English meaning, and a verb, “to ride”.

## License

The content is from [Wiktionary](https://en.wiktionary.org/), by Wiktionary's contributors, under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each entry's authors are listed
in the history of its page, `https://en.wiktionary.org/wiki/<word>`. The extraction is by
[wiktextract](https://github.com/tatuylonen/wiktextract) (Tatu Ylonen, “Wiktextract: Wiktionary as
Machine-Readable Structured Data”, LREC 2022). This directory keeps that license, not the
project's MIT license.
