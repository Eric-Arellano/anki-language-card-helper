import { meaningsRequest } from '@anki-hebrew/card/ai/meanings-request.ts';
import type { MeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import { withDefinitionsOffered } from '@anki-hebrew/card/meanings/edit-list.ts';
import type { MeaningLine, PrepositionChoice } from '@anki-hebrew/card/meanings/line.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';

/**
 * A word to improve the meanings of. At least one meaning's English holds each `meaning` and, for a
 * verb, every one that does takes one of `takes`. Every one also matches `wording`, where it is given.
 * `pictures` is whether the English finds good ones, or Claude's phrase has to take its place. It is
 * given only where that is clear, which it isn't for a verb such as “to eat”.
 */
export type MeaningsCase = {
  name: string;
  request: MeaningsRequest;
  expected: {
    meaning: string;
    takes?: PrepositionChoice[];
    wording?: RegExp;
    pictures?: 'byEnglish' | 'byPhrase';
  }[];
  /** Indices of the learner's lines that make a poor flashcard, so Claude should word them better. */
  reworded: number[];
  /** Indices of the definitions that say the same thing, and no others may combine. */
  combined: number[][];
  /** Indices of the definitions that the learner's lines may cover, so no others go unoffered. */
  covered: number[];
  /** English that only one meaning with each preposition may hold. */
  once: string[];
  /** Indices of the definitions to label, and to list after the everyday ones. */
  uncommon: number[];
  /** The index of the definition to list first, where Wiktionary doesn't. */
  first?: number;
};

type Expectations = Partial<
  Pick<MeaningsCase, 'reworded' | 'combined' | 'covered' | 'once' | 'uncommon' | 'first'>
>;

// `lines` are the list before the definitions it lacks join it. One the learner typed that holds a
// definition word for word stands for it, as checking it does.
function verb(
  name: string,
  [word, wordPointed]: [string, string],
  definitions: string[],
  lines: MeaningLine[],
  expected: MeaningsCase['expected'],
  {
    prepositions = [],
    ...expectations
  }: Expectations & { prepositions?: GovernedPreposition[] } = {},
): MeaningsCase {
  const entry: DictionaryCandidate = {
    ...entryFor([word, wordPointed], definitions),
    wiktionaryPartOfSpeech: 'verb',
    partOfSpeech: 'verb',
    verb: {
      binyan: undefined,
      infinitives: [],
      presents: [],
      futures: [],
      femininePasts: [],
      prepositions,
    },
  };
  const meanings = withDefinitionsOffered(lines, definitions);
  return {
    name,
    request: meaningsRequest({ partOfSpeech: 'verb', word, wordPointed, meanings }, entry),
    expected,
    reworded: [],
    combined: [],
    covered: [],
    once: [],
    uncommon: [],
    ...expectations,
  };
}

function entryFor([title, pointed]: [string, string], definitions: string[]) {
  return { id: 1, title, pointed, definitions, roots: [], alternatives: [] };
}

/** A word of another part of speech, with nothing typed beside its definitions but `lines`. */
function other(
  name: string,
  partOfSpeech: Exclude<PartOfSpeech, 'verb'>,
  [word, wordPointed]: [string, string],
  definitions: string[],
  expected: (string | MeaningsCase['expected'][number])[],
  { lines = [], ...expectations }: Expectations & { lines?: MeaningLine[] } = {},
): MeaningsCase {
  // Only the definitions of an entry that isn't a verb's reach the request.
  const entry: DictionaryCandidate = {
    ...entryFor([word, wordPointed], definitions),
    wiktionaryPartOfSpeech: partOfSpeech,
    partOfSpeech: 'other',
  };
  const meanings = withDefinitionsOffered(lines, definitions);
  return {
    name,
    request: meaningsRequest({ partOfSpeech, word, wordPointed, meanings }, entry),
    expected: expected.map((one) => (typeof one === 'string' ? { meaning: one } : one)),
    reworded: [],
    combined: [],
    covered: [],
    once: [],
    uncommon: [],
    ...expectations,
  };
}

// The definitions are Wiktionary's, as the dictionary holds them.
const LISHMOR: [string, string] = ['לשמור', 'לִשְׁמֹר'];
const LISHMOR_DEFINITIONS = ['to guard', '(by extension) to keep', '(computing) to save'];
const KELEV: [string, string] = ['כלב', 'כֶּלֶב'];
const KELEV_DEFINITIONS = [
  'dog (the species Canis familiaris (sometimes designated Canis lupus familiaris), ' +
    'domesticated for thousands of years and of highly variable appearance because of human ' +
    'breeding)',
  '(derogatory) scoundrel, bitch',
];
const KELEV_TOO_LONG = { english: 'dog, an animal that people keep as a pet at home' };
// Brackets say how much of the English the Hebrew covers, or there are none to say it.
const BRACKETED = /\(/;
const BARE = /^[^(]*$/;
const LEHISTAKEL: [string, string] = ['להסתכל', 'לְהִסְתַּכֵּל'];

const LAKACHAT: [string, string] = ['לקחת', 'לָקַחַת'];
const LAKACHAT_DEFINITIONS = [
  'to take (grasp with the hands)',
  'to take (carry somewhere, remove)',
  'to take (get possession of)',
  'to take (last or expend an amount of time)',
  'to take (ingest or inject a drug)',
  'to take (enroll in a course of study)',
  'to take (capture a photograph)',
  '(archaic) to take as a wife',
];
const KAL: [string, string] = ['קל', 'קַל'];
const KAL_DEFINITIONS = [
  'light (of low weight)',
  '(figuratively) light (of low importance)',
  '(figuratively) easy (not difficult)',
];

export const MEANINGS_CASES: MeaningsCase[] = [
  verb('lishmor, blank', LISHMOR, LISHMOR_DEFINITIONS, [], [{ meaning: 'guard', takes: ['על'] }]),
  verb(
    'lishmor, one typed',
    LISHMOR,
    LISHMOR_DEFINITIONS,
    [{ english: 'to keep, guard' }],
    [{ meaning: 'guard', takes: ['את', 'על'] }],
    { covered: [0, 1], once: ['guard'] },
  ),
  verb(
    'lishmor, asked again for one typed since',
    LISHMOR,
    LISHMOR_DEFINITIONS,
    [
      { english: 'to observe (a holiday)' },
      ...LISHMOR_DEFINITIONS.map(
        (definition): MeaningLine => ({
          english: definition,
          key: definition,
          definitions: [definition],
          onCard: 'no',
          claude: {},
        }),
      ),
    ],
    [{ meaning: 'observe', takes: ['את', 'על'] }],
  ),
  verb(
    'ledaber',
    ['לדבר', 'לְדַבֵּר'],
    ['to speak (say words)'],
    [{ english: 'to speak, talk' }],
    [{ meaning: 'speak', takes: ['עם', 'על', 'ב', 'none'] }],
    { covered: [0], once: ['speak'] },
  ),
  verb(
    'lesaper, blank',
    ['לספר', 'לְסַפֵּר'],
    [
      '(transitive) to tell (a story), to narrate, to recount',
      '(transitive) to cut the hair of, to give a haircut to',
      '(Mishnaic, intransitive) to speak',
      '(Biblical) to declare',
    ],
    [],
    [{ meaning: 'tell', takes: ['את', 'ל', 'על'] }],
    { uncommon: [2, 3] },
  ),
  verb(
    'likro, blank',
    ['לקרוא', 'לִקְרֹא'],
    ['to read', 'to call', 'to crow'],
    [],
    [{ meaning: 'read', takes: ['את', 'ל', 'על'] }],
  ),
  verb(
    'laavod, blank',
    ['לעבוד', 'לַעֲבֹד'],
    [
      'to work, labor',
      'to work, operate, function',
      'to work on, convince, improve',
      'to worship',
      'to dupe, deceive, trick, bullshit, mess with, be played [with עַל (ál) ‘on’]',
    ],
    [],
    [{ meaning: 'work', takes: ['none', 'על', 'עם'] }],
    { prepositions: ['על'], uncommon: [3, 4] },
  ),
  verb(
    'latet, blank',
    ['לתת', 'לָתֵת'],
    [
      'to give',
      'to allow, permit, let',
      '(archaic) to put, place',
      '(archaic, Biblical) to turn into',
    ],
    [],
    [{ meaning: 'give', takes: ['את', 'ל'] }],
    { uncommon: [2, 3] },
  ),
  verb(
    'laazor, את chosen',
    ['לעזור', 'לַעֲזֹר'],
    ['to help, to assist'],
    [{ english: 'to help', preposition: 'את' }],
    [
      { meaning: 'help', takes: ['ל', 'ב', 'עם'] },
      // The definition says only “to help”, but a repeat of the line with ל isn't one with ב.
      { meaning: 'help with', takes: ['ב', 'עם'] },
    ],
    { covered: [0], once: ['help'] },
  ),
  verb(
    'lirtzot, blank',
    ['לרצות', 'לִרְצוֹת'],
    ['To want.', '(Biblical) accept, choose'],
    [],
    [{ meaning: 'want', takes: ['את', 'מ'] }],
    { uncommon: [1] },
  ),
  verb(
    'lachshov, blank',
    ['לחשוב', 'לַחְשֹׁב'],
    ['to think'],
    [],
    [{ meaning: 'think', takes: ['על', 'none'] }],
  ),
  verb(
    'lalechet, all chosen',
    ['ללכת', 'לָלֶכֶת'],
    ['to walk, go', 'to happen, go on', 'to go away, depart'],
    [
      { english: 'to walk, go', preposition: 'ל' },
      { english: 'to happen, go on', preposition: 'none' },
      { english: 'to go away, depart', preposition: 'none' },
    ],
    // The learner's None stays, since you can just say הוא הלך, and “from” gets a line of its own.
    [
      { meaning: 'go away, depart', takes: ['none'] },
      { meaning: 'from', takes: ['מ'] },
    ],
  ),
  verb(
    'lehistakel, blank',
    LEHISTAKEL,
    ['to look at [with בְּ־]'],
    [],
    [{ meaning: 'look', takes: ['ב', 'על'] }],
    { prepositions: ['ב'] },
  ),
  verb(
    'lehistakel, ב chosen',
    LEHISTAKEL,
    ['to look at [with בְּ־]'],
    [{ english: 'to look at', preposition: 'ב' }],
    [{ meaning: 'look at', takes: ['ב', 'על'] }],
    { prepositions: ['ב'], covered: [0], once: ['look at'] },
  ),
  verb(
    'lefached, blank',
    ['לפחד', 'לְפַחֵד'],
    ['To fear, to be afraid or scared.'],
    [],
    [{ meaning: 'afraid of', takes: ['מ'] }],
  ),
  verb(
    'lomar',
    ['לומר', 'לוֹמַר'],
    ['to say, tell', 'to intend', 'to mean'],
    [{ english: 'to say, tell' }],
    [{ meaning: 'say', takes: ['את', 'ל', 'על'] }],
  ),
  verb(
    'lishol, blank',
    ['לשאול', 'לִשְׁאֹל'],
    ['to ask (a question), to query', 'to borrow (an item)'],
    [],
    [
      { meaning: 'ask', takes: ['את', 'על'], wording: /\(|about/ },
      { meaning: 'borrow', takes: ['את', 'מ'] },
    ],
  ),
  verb(
    'lagur, blank',
    ['לגור', 'לָגוּר'],
    ['to dwell, reside, live'],
    [],
    [{ meaning: 'live', takes: ['ב', 'עם'] }],
  ),
  verb(
    'lishmoa, no dictionary',
    ['לשמוע', ''],
    [],
    [{ english: 'to hear' }],
    [{ meaning: 'hear', takes: ['את', 'על', 'מ'] }],
  ),
  verb(
    'lirot, shades',
    ['לראות', 'לִרְאוֹת'],
    [
      'To see, to have vision; figuratively, to perceive.',
      '(archaic) To observe, look at; figuratively, to consider.',
    ],
    [{ english: 'to see' }, { english: 'to watch' }],
    [{ meaning: 'see', takes: ['את', 'ב'] }],
    // לראות is “to watch” only for a show or a game, since watching a person is להסתכל.
    { reworded: [1], covered: [0], once: ['see'] },
  ),
  verb(
    'lehitkasher, blank',
    ['להתקשר', 'לְהִתְקַשֵּׁר'],
    [
      'to phone, call someone on a telephone [with לְ־]',
      'to be connected, to be tied to, to associate, to evoke.',
    ],
    [],
    [{ meaning: 'call', takes: ['ל'] }],
    { prepositions: ['ל'] },
  ),
  verb(
    'levakesh, blank',
    ['לבקש', 'לְבַקֵּשׁ'],
    ['(transitive) to ask for, request', '(formal) to seek, strive for'],
    [],
    [{ meaning: 'ask', takes: ['את', 'מ'] }],
  ),
  verb(
    'lilmod, blank',
    ['ללמוד', 'לִלְמֹד'],
    ['to learn, to study'],
    [],
    [{ meaning: 'learn', takes: ['את', 'על', 'מ', 'none'] }],
  ),
  verb(
    'lashevet, blank',
    ['לשבת', 'לָשֶׁבֶת'],
    [
      'to sit, to be in a position with the torso upright and the legs supported',
      'to sit, to move into such a position',
      'to settle, to establish a residence',
    ],
    [],
    [{ meaning: 'sit', takes: ['none', 'על', 'ב'] }],
    { combined: [[0, 1]] },
  ),
  verb(
    'lifgosh, blank',
    ['לפגוש', 'לִפְגֹּשׁ'],
    [
      'To meet for the first time.',
      'To meet by chance.',
      'To meet intentionally: to have a meeting with.',
    ],
    [],
    [{ meaning: 'meet', takes: ['את'] }],
    { combined: [[0, 1, 2]] },
  ),
  verb(
    'liton, load, blank',
    ['לטעון', 'לִטְעֹן'],
    [
      'to load (a vehicle or beast of burden)',
      'to load (a weapon)',
      'to charge (a battery)',
      '(computing) to load (a file or program)',
    ],
    [],
    [
      { meaning: 'load', takes: ['את', 'על'] },
      { meaning: 'charge', takes: ['את'] },
    ],
  ),
  verb(
    'lakachat, one definition checked',
    LAKACHAT,
    LAKACHAT_DEFINITIONS,
    [{ english: 'to take (get possession of)' }],
    [{ meaning: 'take', takes: ['את', 'מ', 'ל', 'none'] }],
    { uncommon: [7] },
  ),
  verb(
    'lakachat, a saved card with all but the archaic one',
    LAKACHAT,
    LAKACHAT_DEFINITIONS,
    [
      { english: 'to take (in one’s hand)', preposition: 'את' },
      { english: 'to take (somewhere), take away', preposition: 'את' },
      { english: 'to take (someone time)', preposition: 'ל' },
      { english: 'to take (get possession of)', preposition: 'את' },
      { english: 'to take (medicine, a drug)', preposition: 'את' },
      { english: 'to take (a course)', preposition: 'את' },
      { english: 'to take (a photo) (colloquial)', preposition: 'את' },
      { english: 'to take from (someone, somewhere)', preposition: 'מ' },
    ],
    [{ meaning: 'take', takes: ['את', 'מ', 'ל'] }],
    {
      // The third is the learner's line word for word, so it is asked about as a definition.
      covered: [0, 1, 3, 4, 5, 6],
      once: ['hand', 'somewhere)', 'time', 'drug', 'course', 'photo', 'from'],
      uncommon: [7],
    },
  ),
  // Vague English mustn't count as saying every sense of the Hebrew.
  verb(
    'lakachat, a saved card with only “to take”',
    LAKACHAT,
    LAKACHAT_DEFINITIONS,
    [{ english: 'to take', preposition: 'את' }],
    [{ meaning: 'take', takes: ['את', 'מ', 'ל', 'none'] }],
    { covered: [0, 1, 2], uncommon: [7] },
  ),
  verb(
    'leechol, blank',
    ['לאכול', 'לֶאֱכֹל'],
    ['to eat', 'to consume, to use up', 'to devour, to eat up'],
    [],
    [
      { meaning: 'eat', takes: ['את'] },
      { meaning: 'consume', takes: ['את'] },
      { meaning: 'devour', takes: ['את'] },
    ],
  ),
  other(
    'kelev, for its long definition',
    'noun',
    KELEV,
    KELEV_DEFINITIONS,
    [{ meaning: 'dog', wording: BARE, pictures: 'byEnglish' }, 'scoundrel'],
    { uncommon: [1] },
  ),
  other(
    'rechov, for its Biblical sense',
    'noun',
    ['רחוב', 'רְחוֹב'],
    [
      '(Modern Israeli) street',
      '(Biblical) open square, market (an open place in a town where trials and markets were held)',
    ],
    [{ meaning: 'street', wording: BARE, pictures: 'byEnglish' }, 'square'],
    { uncommon: [1] },
  ),
  other(
    'kesef, everyday “money” second',
    'noun',
    ['כסף', 'כֶּסֶף'],
    [
      '(uncountable) silver (a lustrous, white, metallic element, atomic number 47, atomic weight ' +
        '107.87, symbol Ag)',
      'money',
    ],
    [{ meaning: 'money', pictures: 'byEnglish' }, 'silver'],
    { first: 1 },
  ),
  other('kal, an adjective', 'adjective', KAL, KAL_DEFINITIONS, [
    // The English alone finds lamps.
    { meaning: 'light', pictures: 'byPhrase' },
    { meaning: 'easy', pictures: 'byPhrase' },
  ]),
  other('kal, typed “light”', 'adjective', KAL, KAL_DEFINITIONS, ['light', 'easy'], {
    lines: [{ english: 'light' }],
    reworded: [0],
    covered: [0],
  }),
  other(
    'rak, an adverb',
    'adverb',
    ['רק', 'רַק'],
    [
      'only',
      '(Biblical, adversative, conjunctive) however, nonetheless',
      '(Biblical, modal) indeed, truly',
    ],
    [{ meaning: 'only', pictures: 'byPhrase' }, 'however', 'indeed'],
    { uncommon: [1, 2] },
  ),

  // As a word made before the learner had Claude.
  other(
    'nachon, typed and fine',
    'adjective',
    ['נכון', 'נָכוֹן'],
    ['Right, correct.'],
    [{ meaning: 'correct', pictures: 'byPhrase' }],
    { lines: [{ english: 'correct' }], covered: [0], once: ['correct'] },
  ),
  other('kelev, typed too long', 'noun', KELEV, [], ['dog'], {
    lines: [KELEV_TOO_LONG],
    reworded: [0],
  }),
  other(
    'kelev, typed too long beside its definitions',
    'noun',
    KELEV,
    KELEV_DEFINITIONS,
    ['dog', 'scoundrel'],
    { lines: [KELEV_TOO_LONG], reworded: [0], covered: [0], once: ['dog'], uncommon: [1] },
  ),
  other('sefer, typed wrong', 'noun', ['ספר', 'סֵפֶר'], [], ['library'], {
    lines: [{ english: 'library' }],
    reworded: [0],
  }),

  // English that everyday Hebrew splits between this word and another, so the meaning says which
  // part is this one's. Another English word can say it too, like “old, elderly”.
  verb(
    'ladaat, beside להכיר',
    ['לדעת', 'לָדַעַת'],
    [
      'To know (a fact).',
      'To know how (to do something).',
      'To know (a person or place).',
      'To know, to have sex with.',
    ],
    [],
    [{ meaning: 'know', wording: /\(|know (how|about)/ }],
    { uncommon: [3] },
  ),
  verb(
    'lachzor, beside להחזיר',
    ['לחזור', 'לַחֲזֹר'],
    ['to return (to come back after some period of time, or at regular intervals)', 'to repeat.'],
    [],
    [{ meaning: 'return', wording: /\(|back/ }],
  ),
  other(
    'zaken, beside ישן',
    'adjective',
    ['זקן', 'זָקֵן'],
    ['old, elderly, aged'],
    [{ meaning: 'old', wording: /\(|elderly/ }],
  ),
  other(
    'yashan, beside זקן',
    'adjective',
    ['ישן', 'יָשָׁן'],
    ['old, having existed for a long time', 'old, veteran', 'dated, no longer used'],
    [{ meaning: 'old', wording: /\(|long|dated/ }],
  ),
  other(
    'katzar, beside נמוך',
    'adjective',
    ['קצר', 'קָצָר'],
    ['short, having a short length or duration'],
    [{ meaning: 'short', wording: BRACKETED }],
  ),
  other(
    'eifo, beside לאן',
    'adverb',
    ['איפה', 'אֵיפֹה'],
    ['where; at what place', 'where', 'the place where', 'there, here (followed by שֶׁ־)'],
    [{ meaning: 'where', wording: /\(|place|wherever/, pictures: 'byPhrase' }],
    { combined: [[0, 1]] },
  ),
  other(
    'oto, a colloquial word',
    'noun',
    ['אוטו', 'אוֹטוֹ'],
    ['car'],
    [{ meaning: 'car', wording: /\((colloquial|informal)\)/, pictures: 'byEnglish' }],
  ),

  // Words whose English needs no brackets. A true synonym, such as פה for כאן, is one the cards name.
  other(
    'kan, beside its synonym פה',
    'adverb',
    ['כאן', 'כָּאן'],
    ['Here, at this place.'],
    [{ meaning: 'here', wording: BARE, pictures: 'byPhrase' }],
  ),
  other(
    'po, beside its synonym כאן',
    'adverb',
    ['פה', 'פֹּה'],
    ['here, this place, at this place, in this place'],
    [{ meaning: 'here', wording: BARE }],
  ),
  other(
    'achshav',
    'adverb',
    ['עכשיו', 'עַכְשָׁו'],
    ['now'],
    [{ meaning: 'now', wording: BARE, pictures: 'byPhrase' }],
  ),
  other(
    'ir',
    'noun',
    ['עיר', 'עִיר'],
    ['city'],
    [{ meaning: 'city', wording: BARE, pictures: 'byEnglish' }],
  ),
  other(
    'sameach',
    'adjective',
    ['שמח', 'שָׂמֵחַ'],
    ['happy, glad, pleased', 'merry, joyous, cheerful'],
    [{ meaning: 'happy', wording: BARE }],
  ),
  verb(
    'lishon',
    ['לישון', 'לִישֹׁן'],
    ['to sleep, to be asleep'],
    [],
    [{ meaning: 'sleep', wording: BARE }],
  ),
  // Its reply is also `tests/fixtures/claude/meanings-tzara.json`.
  other(
    'tzara, hard to picture',
    'noun',
    ['צרה', 'צָרָה'],
    ['tragedy, trouble, misfortune, distress'],
    [{ meaning: 'trouble', pictures: 'byPhrase' }],
  ),
];
