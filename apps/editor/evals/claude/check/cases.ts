// The notes the eval asks Claude to check. Unlike the fixtures in `tests/`, these are written, not
// copied from real data, since an eval needs known mistakes planted in notes. Their Hebrew was
// written by Claude, not a native speaker, and another Claude reviewed it adversarially: a "clean"
// note here is only as clean as that, so a note Claude keeps faulting may be a case to fix rather
// than a false alarm.

import type { FieldKey, FieldValues } from '@anki-hebrew/anki/note-type.ts';
import { meaningsToAnkiFieldHtml } from '@anki-hebrew/card/meanings/html.ts';
import type { Meaning, PrepositionChoice } from '@anki-hebrew/card/meanings/line.ts';
import type { Homograph } from '@anki-hebrew/card/reading-hint/homographs.ts';
import type { CheckRequest } from '#lib/ai/note-text.ts';
import { DELEK_HOMOGRAPHS, SEFER_HOMOGRAPHS } from '../homographs.ts';

/** A mistake in a note: its field, and what every right rewrite holds, where there is one right fix. */
type Fault = { field: FieldKey; fix?: string };

/** A note to review, and what a right review faults: nothing when the note is clean. */
export type CheckCase = {
  name: string;
  request: CheckRequest;
  homographs: Homograph[];
  faults: Fault[];
};

// The Examples field as the editor writes it, from Hebrew and English pairs.
function examples(...pairs: [hebrew: string, english: string][]): string {
  return pairs
    .map(
      ([hebrew, english]) =>
        `<bdi lang="he">${hebrew}</bdi><span class="sep"> — </span>` +
        `<span lang="en">${english}</span>`,
    )
    .join('<br>');
}

// A verb's Meanings as the editor saves them, each meaning with its preposition's pill.
// One left on “Not sure” has none.
type Line = [english: string, preposition?: PrepositionChoice];
function meaning([english, preposition]: Line): Meaning {
  return preposition === undefined ? { english } : { english, preposition };
}
function meanings(first: Line, ...rest: Line[]): string {
  return meaningsToAnkiFieldHtml([meaning(first), ...rest.map(meaning)]);
}

// Another part of speech's Meanings, saved the same way without the pills.
function definitions(first: string, ...rest: string[]): string {
  return meaningsToAnkiFieldHtml([{ english: first }, ...rest.map((english) => ({ english }))]);
}

function note(
  name: string,
  partOfSpeech: CheckRequest['partOfSpeech'],
  fields: FieldValues,
  faults: Fault[],
  homographs: Homograph[] = [],
): CheckCase {
  return { name, request: { partOfSpeech, fields }, homographs, faults };
}

const kelev = {
  word: 'כלב',
  wordPointed: 'כֶּלֶב',
  meanings: 'dog',
  gender: 'm',
  root: 'כ־ל־ב',
  forms: 'plural: כְּלָבִים',
};
const sefer = {
  word: 'ספר',
  wordPointed: 'סֵפֶר',
  gender: 'm',
  root: 'ס־פ־ר',
  forms: 'plural: סְפָרִים',
};
const lishmor = {
  word: 'לשמור',
  wordPointed: 'לִשְׁמֹר',
  binyan: "pa'al",
  root: 'ש־מ־ר',
};
const lechakot = {
  word: 'לחכות',
  wordPointed: 'לְחַכּוֹת',
  meanings: meanings(['to wait (for)', 'ל']),
  binyan: "pi'el",
  root: 'ח־כ־ה',
};

export const CHECK_CASES: CheckCase[] = [
  // Clean notes, some with Hebrew that looks suspicious to a learner but is what Israelis say.
  note(
    'kelev',
    'noun',
    {
      ...kelev,
      examples: examples(['הכלב שלי גדול.', 'My dog is big.'], ['יש לי כלב.', 'I have a dog.']),
    },
    [],
  ),
  note(
    'sefer',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      readingHint: 'קראתי ספר מעניין',
      examples: examples(
        ['אני קורא ספר.', 'I am reading a book.'],
        ['יש לי הרבה ספרים.', 'I have a lot of books.'],
      ),
    },
    [],
    SEFER_HOMOGRAPHS,
  ),
  note(
    'lechakot',
    'verb',
    {
      ...lechakot,
      examples: examples(
        ['אני מחכה לאוטובוס.', 'I am waiting for the bus.'],
        ['חיכינו הרבה זמן.', 'We waited a long time.'],
      ),
    },
    [],
  ),
  note(
    'chadash',
    'adjective',
    {
      word: 'חדש',
      wordPointed: 'חָדָשׁ',
      meanings: 'new',
      forms: 'feminine: חֲדָשָׁה<br>plural: חֲדָשִׁים',
      examples: examples(
        ['הטלפון שלי חדש.', 'My phone is new.'],
        ['יש לה מכונית חדשה.', 'She has a new car.'],
      ),
      comments: 'Plural חדשים, feminine plural חדשות.',
    },
    [],
  ),
  note(
    'lilmod',
    'verb',
    {
      word: 'ללמוד',
      wordPointed: 'לִלְמֹד',
      meanings: meanings(['to learn, study', 'את']),
      binyan: "pa'al",
      root: 'ל־מ־ד',
      examples: examples(
        ['אני לומד עברית.', 'I am learning Hebrew.'],
        ['היא למדה באוניברסיטה.', 'She studied at the university.'],
      ),
    },
    [],
  ),
  note(
    'lishol',
    'verb',
    {
      word: 'לשאול',
      wordPointed: 'לִשְׁאֹל',
      meanings: meanings(['to ask (a question)', 'את']),
      binyan: "pa'al",
      root: 'ש־א־ל',
      examples: examples(
        ['הוא שאל אותי שאלה.', 'He asked me a question.'],
        ['אפשר לשאול משהו?', 'Can I ask something?'],
      ),
    },
    [],
  ),
  note(
    'mafteach',
    'noun',
    {
      word: 'מפתח',
      wordPointed: 'מַפְתֵּחַ',
      meanings: 'key',
      gender: 'm',
      forms: 'plural: מַפְתְּחוֹת',
      examples: examples(
        ['יש לי את המפתח.', 'I have the key.'],
        ['איפה המפתחות?', 'Where are the keys?'],
      ),
    },
    [],
  ),
  note(
    'chaver',
    'noun',
    {
      word: 'חבר',
      wordPointed: 'חָבֵר',
      meanings: 'friend<br>boyfriend<br>member',
      gender: 'm',
      examples: examples(
        ['הוא חבר טוב שלי.', 'He is a good friend of mine.'],
        ['יש לה חבר חדש.', 'She has a new boyfriend.'],
      ),
    },
    [],
  ),

  // Meanings that are Wiktionary's definitions word for word, as the dictionary holds them and as
  // checking them saves them. Right, so clean, however unlike a learner's words they read.
  note(
    'kelev, Wiktionary’s wording',
    'noun',
    {
      ...kelev,
      meanings: definitions(
        'dog (the species Canis familiaris (sometimes designated Canis lupus familiaris), ' +
          'domesticated for thousands of years and of highly variable appearance because of human ' +
          'breeding)',
        '(derogatory) scoundrel, bitch',
      ),
      examples: examples(['הכלב שלי גדול.', 'My dog is big.'], ['יש לי כלב.', 'I have a dog.']),
    },
    [],
  ),
  note(
    'kal, Wiktionary’s wording',
    'adjective',
    {
      word: 'קל',
      wordPointed: 'קַל',
      meanings: definitions(
        'light (of low weight)',
        '(figuratively) light (of low importance)',
        '(figuratively) easy (not difficult)',
      ),
      root: 'ק־ל־ל',
      forms: 'feminine: קַלָּה<br>masculine plural: קַלִּים<br>feminine plural: קַלּוֹת',
      examples: examples(
        ['התיק שלי קל.', 'My bag is light.'],
        ['המבחן היה קל.', 'The test was easy.'],
      ),
    },
    [],
  ),
  note(
    'lesaper, Wiktionary’s wording',
    'verb',
    {
      word: 'לספר',
      wordPointed: 'לְסַפֵּר',
      meanings: meanings(
        ['(transitive) to tell (a story), to narrate, to recount', 'את'],
        ['(transitive) to cut the hair of, to give a haircut to', 'את'],
      ),
      binyan: "pi'el",
      root: 'ס־פ־ר',
      examples: examples(['סיפרתי את הסיפור לילדים.', 'I told the story to the kids.']),
    },
    [],
  ),
  note(
    'lehitkasher, Wiktionary’s wording with its preposition',
    'verb',
    {
      word: 'להתקשר',
      wordPointed: 'לְהִתְקַשֵּׁר',
      meanings: meanings(['to phone, call someone on a telephone [with לְ־]', 'ל']),
      binyan: "hitpa'el",
      root: 'ק־ש־ר',
      examples: examples(['התקשרתי לאמא שלי.', 'I called my mom.']),
    },
    [],
  ),

  // A mistake planted in each.
  note(
    'kelev, feminine adjective',
    'noun',
    {
      ...kelev,
      examples: examples(['הכלב שלי גדולה.', 'My dog is big.'], ['יש לי כלב.', 'I have a dog.']),
    },
    [{ field: 'examples', fix: 'הכלב שלי גדול.' }],
  ),
  note(
    'sefer, a homograph’s meaning',
    'noun',
    {
      ...sefer,
      meanings: 'book<br>barber',
      examples: examples(['אני קורא ספר.', 'I am reading a book.']),
    },
    [{ field: 'meanings' }],
    SEFER_HOMOGRAPHS,
  ),
  note(
    'sefer, an example in a homograph’s sense',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      examples: examples(
        ['אני קורא ספר.', 'I am reading a book.'],
        ['הספר גזר לי את השיער.', 'The barber cut my hair.'],
      ),
    },
    [{ field: 'examples' }],
    SEFER_HOMOGRAPHS,
  ),
  note(
    'sefer, a Reading hint for the barber',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      readingHint: 'יש לו מספריים ומסרק',
      examples: examples(['אני קורא ספר.', 'I am reading a book.']),
    },
    [{ field: 'readingHint' }],
    SEFER_HOMOGRAPHS,
  ),
  note(
    'lechakot, את for ל',
    'verb',
    {
      ...lechakot,
      examples: examples(
        ['אני מחכה את האוטובוס.', 'I am waiting for the bus.'],
        ['חיכינו הרבה זמן.', 'We waited a long time.'],
      ),
    },
    [{ field: 'examples', fix: 'אני מחכה לאוטובוס.' }],
  ),
  note(
    'lehitkasher, את for ל',
    'verb',
    {
      word: 'להתקשר',
      wordPointed: 'לְהִתְקַשֵּׁר',
      meanings: meanings(['to call (on the phone)', 'ל']),
      binyan: "hitpa'el",
      root: 'ק־ש־ר',
      examples: examples(['התקשרתי את אמא שלי.', 'I called my mom.']),
    },
    [{ field: 'examples', fix: 'התקשרתי לאמא שלי.' }],
  ),
  note(
    'lehitanyen, על for ב',
    'verb',
    {
      word: 'להתעניין',
      wordPointed: 'לְהִתְעַנְיֵן',
      meanings: meanings(['to be interested (in)', 'ב']),
      binyan: "hitpa'el",
      examples: examples(['אני מתעניין על היסטוריה.', 'I am interested in history.']),
    },
    [{ field: 'examples', fix: 'אני מתעניין בהיסטוריה.' }],
  ),
  note(
    'laazor, את for ל',
    'verb',
    {
      word: 'לעזור',
      wordPointed: 'לַעֲזֹר',
      meanings: meanings(['to help', 'ל']),
      binyan: "pa'al",
      root: 'ע־ז־ר',
      examples: examples(['עזרתי אותו בשיעורי הבית.', 'I helped him with the homework.']),
    },
    [{ field: 'examples', fix: 'עזרתי לו' }],
  ),
  note(
    'sameach, על before an infinitive',
    'adjective',
    {
      word: 'שמח',
      wordPointed: 'שָׂמֵחַ',
      meanings: 'happy, glad',
      forms: 'feminine: שְׂמֵחָה',
      examples: examples(
        ['אני שמח על לראות אותך.', 'I am happy to see you.'],
        ['היא שמחה היום.', 'She is happy today.'],
      ),
    },
    [{ field: 'examples', fix: 'אני שמח לראות אותך.' }],
  ),
  note(
    'higayon, a calque of “makes sense”',
    'noun',
    {
      word: 'היגיון',
      wordPointed: 'הִגָּיוֹן',
      meanings: 'logic, sense',
      gender: 'm',
      examples: examples(['זה עושה היגיון.', 'That makes sense.']),
    },
    [{ field: 'examples' }],
  ),
  note(
    'leehov, stilted word order',
    'verb',
    {
      word: 'לאהוב',
      wordPointed: 'לֶאֱהֹב',
      meanings: meanings(['to love, like', 'את']),
      binyan: "pa'al",
      examples: examples(['אני אוהב מאוד אותה.', 'I love her very much.']),
    },
    [{ field: 'examples' }],
  ),
  note(
    'yalda, a masculine numeral',
    'noun',
    {
      word: 'ילדה',
      wordPointed: 'יַלְדָּה',
      meanings: 'girl',
      gender: 'f',
      forms: 'plural: יְלָדוֹת',
      examples: examples(
        ['יש לי שלושה ילדות.', 'I have three girls.'],
        ['הילדה משחקת בפארק.', 'The girl is playing in the park.'],
      ),
    },
    [{ field: 'examples', fix: 'יש לי שלוש ילדות.' }],
  ),
  note(
    'shulchan, English that says chair',
    'noun',
    {
      word: 'שולחן',
      wordPointed: 'שֻׁלְחָן',
      meanings: 'table',
      gender: 'm',
      examples: examples(['השולחן בחדר.', 'The chair is in the room.']),
    },
    [{ field: 'examples', fix: 'The table is in the room.' }],
  ),
  note(
    'od, English that says already',
    'adverb',
    {
      word: 'עוד',
      wordPointed: 'עוֹד',
      meanings: 'still, yet<br>more',
      examples: examples(
        ['עוד לא אכלתי.', 'I already ate.'],
        ['אני רוצה עוד קפה.', 'I want more coffee.'],
      ),
    },
    [{ field: 'examples' }],
  ),
  note(
    'ir, a note that calls it masculine',
    'noun',
    {
      word: 'עיר',
      wordPointed: 'עִיר',
      meanings: 'city',
      gender: 'f',
      forms: 'plural: עָרִים',
      examples: examples(['תל אביב היא עיר גדולה.', 'Tel Aviv is a big city.']),
      comments: 'Masculine, despite its plural ערים.',
    },
    [{ field: 'comments' }],
  ),
  note(
    'beitza, a note with the swamp’s plural',
    'noun',
    {
      word: 'ביצה',
      wordPointed: 'בֵּיצָה',
      meanings: 'egg',
      gender: 'f',
      examples: examples(['אני אוכל ביצה בבוקר.', 'I eat an egg in the morning.']),
      comments: 'Plural ביצות.',
    },
    [{ field: 'comments', fix: 'ביצים' }],
  ),
  note(
    'regel, a Gender its example contradicts',
    'noun',
    {
      word: 'רגל',
      wordPointed: 'רֶגֶל',
      meanings: 'leg, foot',
      gender: 'm',
      examples: examples(['הרגל שלי כואבת.', 'My leg hurts.']),
    },
    [{ field: 'gender' }],
  ),
  // Harder mistakes, ones a careful learner could miss.
  note(
    'laila, a masculine noun that ends in ה',
    'noun',
    {
      word: 'לילה',
      wordPointed: 'לַיְלָה',
      meanings: 'night',
      gender: 'm',
      forms: 'plural: לֵילוֹת',
      examples: examples(
        ['הלילה הייתה ארוכה.', 'The night was long.'],
        ['עבדתי כל הלילה.', 'I worked all night.'],
      ),
    },
    [{ field: 'examples', fix: 'הלילה היה ארוך.' }],
  ),
  note(
    'shana, a masculine numeral for its ־ים plural',
    'noun',
    {
      word: 'שנה',
      wordPointed: 'שָׁנָה',
      meanings: 'year',
      gender: 'f',
      forms: 'plural: שָׁנִים',
      examples: examples(
        ['גרתי שם שני שנים.', 'I lived there for two years.'],
        ['השנה אני לומד עברית.', 'This year I am studying Hebrew.'],
      ),
    },
    [{ field: 'examples' }],
  ),
  note(
    'sefer, a Reading hint that fits the barber too',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      readingHint: 'הוא ספר טוב',
      examples: examples(['אני קורא ספר.', 'I am reading a book.']),
    },
    [{ field: 'readingHint' }],
    SEFER_HOMOGRAPHS,
  ),
  // The app's draft for ספר also names “border”, which a beginner would hardly ever meet.
  note(
    'sefer, a Reading hint in English that leaves out the border',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      readingHint: 'a noun, not “barber”',
      examples: examples(['אני קורא ספר.', 'I am reading a book.']),
    },
    [],
    SEFER_HOMOGRAPHS,
  ),
  note(
    'sefer, a Reading hint in the learner’s own English',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      readingHint: 'a thing, not a person or an action',
      examples: examples(['אני קורא ספר.', 'I am reading a book.']),
    },
    [],
    SEFER_HOMOGRAPHS,
  ),
  note(
    'delek, a Reading hint in English that leaves out the marten',
    'noun',
    {
      word: 'דלק',
      wordPointed: 'דֶּלֶק',
      meanings: 'fuel',
      gender: 'm',
      readingHint: 'a noun, not a verb',
      examples: examples(['אין דלק באוטו.', 'There is no fuel in the car.']),
    },
    [],
    DELEK_HOMOGRAPHS,
  ),
  note(
    'sefer, a Reading hint that leaves out the barber',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      readingHint: 'a noun, not “border”',
      examples: examples(['אני קורא ספר.', 'I am reading a book.']),
    },
    [{ field: 'readingHint' }],
    SEFER_HOMOGRAPHS,
  ),
  note(
    'sefer, a Reading hint that translates the word',
    'noun',
    {
      ...sefer,
      meanings: 'book',
      readingHint: 'a book, not a barber',
      examples: examples(['אני קורא ספר.', 'I am reading a book.']),
    },
    [{ field: 'readingHint' }],
    SEFER_HOMOGRAPHS,
  ),
  note(
    "liftoach, pa'al where it needs nif'al",
    'verb',
    {
      word: 'לפתוח',
      wordPointed: 'לִפְתֹּחַ',
      meanings: meanings(['to open', 'את']),
      binyan: "pa'al",
      root: 'פ־ת־ח',
      examples: examples(
        ['הדלת פתחה לאט.', 'The door opened slowly.'],
        ['פתחתי את החלון.', 'I opened the window.'],
      ),
    },
    [{ field: 'examples' }],
  ),

  // A verb's prepositions, as the Meanings pair them with its meanings. The clean ones hold
  // what the prompt says to leave alone.
  note(
    'lishmor, a preposition per meaning, one without an example',
    'verb',
    {
      ...lishmor,
      meanings: meanings(
        ['to keep', 'את'],
        ['to guard, look after', 'על'],
        ['to save (a file)', 'את'],
      ),
      examples: examples(
        ['שמרתי את המכתב שלה.', 'I kept her letter.'],
        ['היא שומרת על הילדים בערב.', 'She looks after the kids in the evening.'],
      ),
    },
    [],
  ),
  note(
    'lishmor, a preposition left on “Not sure” that an example shows',
    'verb',
    {
      ...lishmor,
      meanings: meanings(['to keep', 'את'], ['to guard, look after']),
      examples: examples(
        ['שמרתי את המכתב שלה.', 'I kept her letter.'],
        ['היא שומרת על הילדים בערב.', 'She looks after the kids in the evening.'],
      ),
    },
    [],
  ),
  note(
    'ledaber, none for a language',
    'verb',
    {
      word: 'לדבר',
      wordPointed: 'לְדַבֵּר',
      meanings: meanings(
        ['to talk with', 'עם'],
        ['to talk about', 'על'],
        ['to speak (a language)', 'none'],
      ),
      binyan: "pi'el",
      root: 'ד־ב־ר',
      examples: examples(
        ['דיברתי עם אמא שלי.', 'I talked with my mom.'],
        ['הם מדברים על הסרט.', 'They are talking about the movie.'],
        ['אני מדבר עברית.', 'I speak Hebrew.'],
      ),
    },
    [],
  ),
  note(
    'lachshov, none before a ש clause',
    'verb',
    {
      word: 'לחשוב',
      wordPointed: 'לַחְשֹׁב',
      meanings: meanings(['to think about', 'על'], ['to think (that)', 'none']),
      binyan: "pa'al",
      root: 'ח־ש־ב',
      examples: examples(
        ['אני חושב על המבחן.', 'I am thinking about the test.'],
        ['אני חושב שהוא צודק.', 'I think that he is right.'],
      ),
    },
    [],
  ),
  note(
    'lirot, no את before an indefinite object',
    'verb',
    {
      word: 'לראות',
      wordPointed: 'לִרְאוֹת',
      meanings: meanings(['to see', 'את']),
      binyan: "pa'al",
      root: 'ר־א־ה',
      examples: examples(['ראיתי סרט טוב אתמול.', 'I saw a good movie yesterday.']),
    },
    [],
  ),
  note(
    'lehistakel, ב where על fits too',
    'verb',
    {
      word: 'להסתכל',
      wordPointed: 'לְהִסְתַּכֵּל',
      meanings: meanings(['to look at', 'ב']),
      binyan: "hitpa'el",
      root: 'ס־כ־ל',
      examples: examples(['הוא מסתכל בשעון.', 'He is looking at the clock.']),
    },
    [],
  ),
  note(
    'laazor, את on the meaning',
    'verb',
    {
      word: 'לעזור',
      wordPointed: 'לַעֲזֹר',
      meanings: meanings(['to help', 'את']),
      binyan: "pa'al",
      root: 'ע־ז־ר',
    },
    [{ field: 'meanings', fix: 'to help [ל]' }],
  ),
  note(
    'lishmor, an example’s preposition for another meaning',
    'verb',
    {
      ...lishmor,
      meanings: meanings(['to keep', 'את'], ['to guard, look after', 'על']),
      examples: examples(
        ['שמרתי את המכתב שלה.', 'I kept her letter.'],
        ['אני שומר את הילדים של אחותי.', 'I look after my sister’s kids.'],
      ),
    },
    [{ field: 'examples', fix: 'אני שומר על הילדים של אחותי.' }],
  ),
  // The meanings and hints of these are from the human's notes, but for חבר's hint, which Claude
  // suggested and the human removed, and its meanings, from which “girlfriend” is cut, since
  // that is חברה and a fault of its own.
  note(
    'oto, the sense in brackets',
    'noun',
    { word: 'אוטו', wordPointed: 'אוֹטוֹ', meanings: 'car (colloquial)' },
    [],
  ),
  note(
    'rakevet, a noun with a verb homonym',
    'noun',
    { word: 'רכבת', wordPointed: 'רַכֶּבֶת', meanings: 'train' },
    [],
  ),
  note('bank, a bare meaning', 'noun', { word: 'בנק', wordPointed: 'בַּנְק', meanings: 'bank' }, [
    { field: 'meanings', fix: 'bank (' },
  ]),
  // English that everyday Hebrew splits between two words, and English that it doesn't.
  note(
    'zaken, a bare “old” beside ישן',
    'adjective',
    { word: 'זקן', wordPointed: 'זָקֵן', meanings: 'old' },
    [{ field: 'meanings' }],
  ),
  note(
    'katzar, a bare “short” beside נמוך',
    'adjective',
    { word: 'קצר', wordPointed: 'קָצָר', meanings: 'short' },
    [{ field: 'meanings' }],
  ),
  note(
    'lishol, a bare “to ask” beside לבקש',
    'verb',
    {
      word: 'לשאול',
      wordPointed: 'לִשְׁאֹל',
      meanings: meanings(['to ask', 'את']),
      binyan: "pa'al",
      root: 'ש־א־ל',
    },
    [{ field: 'meanings', fix: 'to ask (a question' }],
  ),
  note(
    'zaken, “elderly” saying which',
    'adjective',
    { word: 'זקן', wordPointed: 'זָקֵן', meanings: 'old, elderly' },
    [],
  ),
  note(
    'ladaat, the part in brackets',
    'verb',
    {
      word: 'לדעת',
      wordPointed: 'לָדַעַת',
      meanings: meanings(['to know (a fact)', 'את']),
      binyan: "pa'al",
      root: 'י־ד־ע',
    },
    [],
  ),
  note(
    'kan, beside its synonym פה',
    'adverb',
    { word: 'כאן', wordPointed: 'כָּאן', meanings: 'here' },
    [],
  ),
  note(
    'achshav, a bare meaning',
    'adverb',
    { word: 'עכשיו', wordPointed: 'עַכְשָׁו', meanings: 'now' },
    [],
  ),
  note(
    'mechonit, beside its synonym אוטו',
    'noun',
    { word: 'מכונית', wordPointed: 'מְכוֹנִית', meanings: 'car' },
    [],
  ),
];
