// What the editor says about each field: when to fill it and what to write.
//
// The help speaks of what the human sees when studying, never of Anki's card names: the Writing hint
// shows beside the English, and the Reading hint under the Hebrew. Neither may give the
// answer away. An example goes in “curly quotes”, which `quotedParts` finds.
import type { FieldKey, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { FIELD_LABELS } from './field-labels.ts';

/**
 * Guidance shown as a one-line `summary`, enough on its own to fill the field, with an `example`
 * folded under it.
 */
export type Guidance = { summary: string; example?: string };

/** The whole of `guidance` as one paragraph, for Claude, which sees no fold. */
export function guidanceText({ summary, example }: Guidance): string {
  return [summary, example && `For example, ${example}`].filter(Boolean).join(' ');
}

// Given per part of speech where its examples differ.
export type FieldHelp = Guidance | Partial<Record<PartOfSpeech, Guidance>>;

// Folded under the part of speech's choices, to tell them apart. Which form of the word to type
// is left to the word's own labels.
export const PART_OF_SPEECH_HELP: Record<PartOfSpeech, string> = {
  noun: 'a person, thing or idea, like “כֶּלֶב”.',
  verb: 'an action or state, like “לָלֶכֶת”.',
  adjective: 'a word that describes a noun, like “גָּדוֹל”.',
  adverb: 'a word that says how, when or where, like “מַהֵר” or “עַכְשָׁו”.',
  preposition: 'a word that links a noun to the sentence, like “עַל” or “לִפְנֵי”.',
  phrase: 'a greeting or set expression, like “תּוֹדָה” or “מַה נִּשְׁמַע”.',
  other: 'everything else, like “אֲנִי”, “אֲבָל” or “שְׁנַיִם”.',
};

/** Shown below a verb's meanings, each with its preposition: a line, then a bullet for each case. */
export const VERB_MEANING_PREPOSITION_HELP = {
  lead: 'For each meaning, choose the preposition that comes between the verb and its object.',
  cases: [
    '“אֶת” is one of the choices. It marks a definite object: “to see” takes “אֶת”, while “to ' +
      'help” takes “לְ־”.',
    '“None” is for a meaning that never takes an object, like “to sleep”.',
    'If a meaning takes one preposition for one thing and another for something else, split it ' +
      'into two meanings, like “to talk with” (“עִם”) and “to talk about” (“עַל”).',
    'If more than one fits, choose the one you want to practice.',
  ],
} as const;

/** Help for the whole section of variants, since help on each field would repeat itself. */
export const VARIANTS_HELP = "A variant quizzes you on a form of the word that's hard to remember.";

// A hint that only says which sense of the English is meant belongs in the meaning, which every
// card shows, and leaves this field for the rarer case of two Hebrew words.
function writingHintHelp(example: string): Guidance {
  return {
    summary:
      'If more than one Hebrew word could mean the English, say which one you want without ' +
      'giving it away.',
    example:
      `${example} To say which sense of the English you mean, add it to the meaning in ` +
      'brackets instead, like “bank (for money)”.',
  };
}

const TO_ASK_WRITING_HINT = writingHintHelp(
  '“to ask” could be לשאול or לבקש, so for לשאול write “a question, not a favor”.',
);

function readingHintHelp(example: string): Guidance {
  return {
    summary:
      'If the Hebrew without niqqud could be read as more than one word, write a short hint that ' +
      'shows which one.',
    example: `${example} Don't translate the word, because the English is the answer.`,
  };
}

const BOOK_READING_HINT = readingHintHelp(
  'ספר could be “book”, “barber” or “he counted”, so for “book” write “a noun, not ‘barber’” or ' +
    '“קראתי ספר”.',
);

function howToReplaceTheDraft(example: string): string {
  return (
    "Say in English what the word isn't, as the card helper's draft does. Or write a short Hebrew " +
    `phrase, using only words you know. ${example} ` +
    "Don't translate the word in your hint, because the English is the answer."
  );
}

const HOW_TO_REPLACE_THE_BOOK_DRAFT = howToReplaceTheDraft(
  "For “book”, you could write “קראתי ספר” (I read a book), which doesn't fit “barber”.",
);

/** How to write a Reading hint in place of the draft, folded under the hint. */
export const HOW_TO_REPLACE_THE_DRAFT: Record<PartOfSpeech, string> = {
  noun: HOW_TO_REPLACE_THE_BOOK_DRAFT,
  verb: howToReplaceTheDraft(
    "For “to turn”, you could write “לפנות ימינה” (to turn right), which doesn't fit “to clear”.",
  ),
  adjective: howToReplaceTheDraft(
    "For “old”, you could write “בית ישן” (an old house), which doesn't fit “sleeping”.",
  ),
  adverb: HOW_TO_REPLACE_THE_BOOK_DRAFT,
  preposition: howToReplaceTheDraft(
    "For “with”, you could write “באתי עם חבר” (I came with a friend), which doesn't fit “a people”.",
  ),
  phrase: HOW_TO_REPLACE_THE_BOOK_DRAFT,
  other: HOW_TO_REPLACE_THE_BOOK_DRAFT,
};

/**
 * In place of the Reading hint's help in `FIELD_HELP`, for a word with other readings. It shows beside
 * the list of them, which is why the word has a hint.
 */
export function neededReadingHintHelp({
  isDraft,
  isMissing,
}: {
  isDraft: boolean;
  isMissing: boolean;
}): Guidance {
  if (isMissing) return { summary: 'Your card needs a hint that shows which word to read.' };
  const nextStep = isDraft
    ? 'The card helper drafted the hint, and you can edit it.'
    : "Make sure your hint doesn't also fit the other words.";
  return {
    summary: `Your card will show this hint, so you'll know which word to read. ${nextStep}`,
  };
}

// An adverb's or phrase's form never changes.
function examplesHelp(example: string, { varied = true } = {}): Guidance {
  const variety = varied ? ', and in a different form each time' : '';
  return {
    summary: `Short, simple sentences that use the word, each with its English${variety}.`,
    example,
  };
}

const TRAIN_EXAMPLES = examplesHelp(
  '“נסענו ברכבת לחיפה.” (We took the train to Haifa.) or “הרכבות מלאות בבוקר.” (The trains are ' +
    'full in the morning.) for רכבת.',
);

function variantAnswerHelp(example: string): Guidance {
  return { summary: 'The Hebrew you should remember.', example };
}

// Variant 1's help sits right above Variant 2, so Variant 2 needs none. A variant's images need no
// help here, since their own box offers the search and says to paste.
export const FIELD_HELP = {
  writingHint: {
    noun: writingHintHelp(
      '“time” could be זמן or פעם, so for פעם write “an occasion, not a duration”.',
    ),
    verb: TO_ASK_WRITING_HINT,
    adjective: writingHintHelp(
      '“old” could be זקן or ישן, so for זקן write “a person, not a thing”.',
    ),
    adverb: writingHintHelp(
      '“more” could be יותר or עוד, so for יותר write “comparing, as in ‘more expensive’”.',
    ),
    preposition: writingHintHelp("“at” could be ב or אצל, so for אצל write “at a person's home”."),
    phrase: writingHintHelp(
      '“how are you?” could be “מה שלומך” or “מה נשמע”, so for “מה נשמע” write “casual”.',
    ),
    other: TO_ASK_WRITING_HINT,
  },
  readingHint: {
    noun: BOOK_READING_HINT,
    verb: readingHintHelp(
      'לפנות could be “to turn” or “to clear”, so for “to turn” write “not ‘to clear’” or “לפנות ימינה”.',
    ),
    adjective: readingHintHelp(
      'ישן could be “old” or “sleeping”, so for “old” write “not ‘sleeping’” or “בית ישן”.',
    ),
    adverb: BOOK_READING_HINT,
    preposition: readingHintHelp(
      'עם could be “with” or “a people”, so for “with” write “not ‘a people’” or “באתי עם חבר”.',
    ),
    phrase: BOOK_READING_HINT,
    other: BOOK_READING_HINT,
  },
  forms: {
    preposition: {
      summary: 'Any pronoun endings you want to remember, one per line, each after a short label.',
      example: 'for לִפְנֵי, “me: לְפָנַי”, then “us: לְפָנֵינוּ” on the next line.',
    },
    other: {
      summary: "The word's other forms, one per line, each after a short label.",
      example: 'for the number שְׁנַיִם, “feminine: שְׁתַּיִם”, then “before a noun: שְׁנֵי” on the next line.',
    },
  },
  variant1Prompt: {
    noun: {
      summary: "What you'll be shown.",
      example: "“good tables” for שולחן's irregular plural, or “female dog” for כלב.",
    },
    verb: {
      summary: "What you'll be shown, only for a form the infinitive and past don't predict.",
      example: "“I will learn” for ללמוד, whose future's vowel isn't the infinitive's.",
    },
    adjective: {
      summary: "What you'll be shown.",
      example: "“other (feminine)” for אחר's irregular feminine.",
    },
    preposition: {
      summary: "What you'll be shown.",
      example: "“with me” for עם's irregular form.",
    },
    phrase: {
      summary: "What you'll be shown, for wording that changes with who you address.",
      example: '“welcome (to a woman)” for “ברוך הבא”.',
    },
    other: { summary: "What you'll be shown, for a form that doesn't follow the usual pattern." },
  },
  variant1Answer: {
    noun: variantAnswerHelp('“שֻׁלְחָנוֹת טוֹבִים” for “good tables”, or “כַּלְבָּה” for “female dog”.'),
    verb: variantAnswerHelp('“אֶלְמַד” for “I will learn”.'),
    adjective: variantAnswerHelp('“אַחֶרֶת” for “other (feminine)”.'),
    preposition: variantAnswerHelp('“אִתִּי” for “with me”.'),
    phrase: variantAnswerHelp('“בְּרוּכָה הַבָּאָה” for “welcome (to a woman)”.'),
    other: { summary: 'The Hebrew you should remember, copied from the forms above.' },
  },
  examples: {
    noun: TRAIN_EXAMPLES,
    verb: examplesHelp(
      '“הלכנו לים אחרי העבודה.” (We went to the beach after work.) or “אני צריך ללכת עכשיו.” ' +
        '(I need to go now.) for ללכת.',
    ),
    adjective: examplesHelp(
      '“יש להם בית גדול.” (They have a big house.) or “הערים הגדולות יקרות.” (The big cities are ' +
        'expensive.) for גדול.',
    ),
    adverb: examplesHelp('“הוא תמיד אוכל מהר.” (He always eats fast.) for מהר.', { varied: false }),
    preposition: examplesHelp(
      '“שמתי את המפתחות על השולחן.” (I put the keys on the table.) for על.',
    ),
    phrase: examplesHelp('“תודה על העזרה אתמול!” (Thanks for the help yesterday!) for תודה.', {
      varied: false,
    }),
    other: TRAIN_EXAMPLES,
  },
  // Comments show only under the answer, so they may name the word and the words it competes with.
  // No fold, since the learner has already clicked a button to see the field.
  comments: {
    summary:
      'Anything you want to see with the answer, like “homophone with קרה (to happen)” for קרא.',
  },
} as const satisfies Partial<Record<FieldKey, FieldHelp>>;

export function isGuidance(help: FieldHelp): help is Guidance {
  return 'summary' in help;
}

/** How the editor shows a field: its name, and what it says about when to fill it. */
export function fieldDisplay(
  key: FieldKey,
  partOfSpeech: PartOfSpeech,
): {
  label: string;
  help?: Guidance;
} {
  const helpByField: Partial<Record<FieldKey, FieldHelp>> = FIELD_HELP;
  const help = helpByField[key];
  return {
    label: FIELD_LABELS[key],
    help: help === undefined || isGuidance(help) ? help : help[partOfSpeech],
  };
}

type TextPart = { text: string; quoted: boolean };

/** `text` split around its “quoted” examples, without the quote marks. */
export function quotedParts(text: string): TextPart[] {
  return text
    .split(/“([^”]*)”/)
    .map((part, index) => ({ text: part, quoted: index % 2 === 1 }))
    .filter((part) => part.quoted || part.text !== '');
}
