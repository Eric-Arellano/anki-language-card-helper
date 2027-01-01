// What “Improve with Claude” tells Claude about a word's meanings that depends on its part of speech.
// The rules every word shares are in `meanings.ts`. An example belongs here, since a verb's would
// only distract Claude from a noun.

import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import { PREPOSITION_RULES } from './verb-prepositions.ts';

export type MeaningRules = {
  /** What the prompt calls the word, in lowercase. */
  called: string;
  /** What the card does with the meanings. */
  card: string;
  /** What the learner reads beside them. */
  help: string[];
  /** Sections for this part of speech alone, before those on the definitions and the lines. */
  background: string[];
  /** Dictionary labels that an everyday meaning drops. */
  droppedLabels: string;
  /** When a definition becomes several meanings, and when several become one. */
  definitions: string[];
  /** What to do with a definition that says the same as one of the learner's lines. */
  repeats: string;
  /** What a line of the learner's holds beyond its English, after “The learner’s lines”. */
  lineFormat?: string;
  lines: string[];
  /** Sections on the meanings Claude may add. */
  adding: string[];
  /** How the deck writes a meaning. */
  english: string;
  /** A meaning whose English Hebrew splits between two words, and what the other word says. */
  splitEnglish: string;
  /** What to put in the answer's fields that only this part of speech has. */
  answerFields: string[];
};

const VERB_HELP = [
  VERB_MEANING_PREPOSITION_HELP.lead,
  ...VERB_MEANING_PREPOSITION_HELP.cases.map((line) => `- ${line}`),
].join('\n');

// Trials set these rules. Without them Claude kept the two “to sit” definitions of ישב apart, combined
// “to eat” with “to devour”, and replaced a None the learner chose where מ fits too.
const VERB_RULES: MeaningRules = {
  called: 'verb',
  card:
    'The card lists the verb’s English meanings, each with the preposition the verb takes in that ' +
    'meaning, and quizzes the learner on each preposition.',
  help: [`This is the help they see when they choose a preposition:\n\n${VERB_HELP}`],
  background: [`Prepositions:\n${PREPOSITION_RULES}`],
  droppedLabels: '“(transitive)” and “(computing)”',
  definitions: [
    'Make several meanings of a definition when its roles take different prepositions a ' +
      'beginner meets often, as “to talk” becomes “to talk with” עם and “to talk about” על. Where ' +
      'the verb takes a different preposition for the person than for the thing, like לספר, give ' +
      'each its own meaning.',
    'Where the learner chose a preposition for a definition, give one of its meanings that ' +
      'preposition, unless the verb never takes it in that meaning.',
    'Combine definitions into one meaning when learning one is learning the others: the same ' +
      'act with the same preposition, told apart only by the circumstances, like “to find by ' +
      'chance” and “to find by searching”, or by being in a position and getting into it, like ' +
      '“to be lying down” and “to lie down”. Definitions stay apart when they are done to ' +
      'different kinds of things, like “to run (a race)” and “to run (a program)”, or say more or ' +
      'less than each other, like “to break” and “to shatter”.',
  ],
  // A card quizzes each preposition, so only a meaning with the same one is a repeat.
  repeats:
    'A definition that says the same as one of the learner’s lines, with the same preposition, gets ' +
    'no meaning of its own, even where its English has more words: “to start, begin” teaches nothing ' +
    'new beside “to start”. Put its number in that line’s `definitions` instead. This leaves out ' +
    'only a meaning with the line’s own preposition. Still give a meaning for each other ' +
    'preposition that a beginner often meets, such as “to start with” ב, and for any sense of the ' +
    'definition that no line has.',
  lineFormat: ', each ending in the preposition they chose, if any',
  lines: [
    'Keep a preposition they chose unless the verb never takes it in that meaning. Where ' +
      'another would fit too, keep theirs.',
    'Keep a None they chose when the meaning is often said with no object after it.',
    'When a beginner often meets the line’s meaning with another preposition too, add a ' +
      'meaning for that preposition, with the line’s number in `from` and English that names what ' +
      'follows, like “to go away from, leave (a place)” מ beside their “to go away, depart”. Never ' +
      'add one with the line’s own preposition.',
  ],
  adding: [
    'Add a meaning that neither the dictionary nor the learner has only when another preposition ' +
      'gives the verb a different sense that a beginner would meet in everyday speech, like “to ' +
      'look after” על beside “to keep” את. A preposition that only says with whom, where or how it ' +
      'happens doesn’t count, nor does a slang or formal sense. Set its `from` to null and its ' +
      '`definitions` to an empty list. Most verbs need none added.',
  ],
  english:
    'English starting “to” after any label, short, with commas between shades of one ' +
    'sense (“to walk, go”). Add a few words in parentheses when they tell the meaning from ' +
    'the verb’s others (“to run (a program)”), and the English preposition when it tells roles ' +
    'apart (“to talk with”).',
  splitEnglish: '“to ask (a question)” for לשאול, since לבקש is “to ask” for a favor',
  answerFields: [
    '`note`: null, unless a preposition the learner chose is wrong here, or another preposition ' +
      'is as common in this meaning. Then say why in a few words of English, naming the Hebrew ' +
      'preposition. The learner’s choice stays on their card, so don’t say you changed it.',
  ],
};

/** The rules for a word whose meanings take no preposition, with examples of its own kind. */
function rulesWithoutPrepositions({
  called,
  droppedLabels,
  combining,
  english,
  splitEnglish,
}: Pick<MeaningRules, 'called' | 'droppedLabels' | 'english' | 'splitEnglish'> & {
  /** When several definitions become one meaning. */
  combining: string;
}): MeaningRules {
  return {
    called,
    card:
      `The card lists the ${called}’s English meanings. It quizzes the learner on them from the ` +
      'Hebrew, and on the Hebrew from them.',
    help: [],
    background: [],
    droppedLabels,
    definitions: ['Never make several meanings of one definition.', combining],
    repeats:
      'A definition that says the same as one of the learner’s lines gets no meaning of its own, ' +
      'even where its English has more words, as “glad, pleased” does beside “glad”. Put its number ' +
      'in that line’s `definitions` instead. One in another sense still gets a meaning of its own.',
    lines: [],
    adding: [
      'Never add a meaning that neither the dictionary nor the learner has. A meaning with a null ' +
        '`from` always has a number in `definitions`.',
    ],
    english,
    splitEnglish,
    answerFields: [],
  };
}

const NOUN_RULES = rulesWithoutPrepositions({
  called: 'noun',
  droppedLabels: '“(uncountable)”, “(anatomy)” and “(Modern Israeli)”',
  combining:
    'Combine definitions into one meaning only when they name the same thing in other words, like ' +
    '“place (location or position)” and “place, locality, spot”. Definitions stay apart when they ' +
    'name different things, even close ones, like “arm” and “hand”, or when one is narrower than ' +
    'the other, like “friend” and “boyfriend”.',
  english:
    'English with no “a” or “the”, short, with commas between words for one sense (“bag, ' +
    'satchel”). Name the thing rather than describe it, so leave out what an encyclopedia would ' +
    'add. Add a few words in parentheses when the English alone could be taken for another ' +
    'thing (“case (in court)”).',
  splitEnglish: '“wall (of a room)”, since another word is for the wall around a city',
});

const ADJECTIVE_RULES = rulesWithoutPrepositions({
  called: 'adjective',
  droppedLabels: '“(figuratively)” and “(of a person)”',
  combining:
    'Combine definitions into one meaning only when they give the same quality, told apart by no ' +
    'more than what has it, like “open (of a door)” and “open (of a box)”. Definitions stay apart ' +
    'when they give different qualities, even under one English word, like “hard (resistant to ' +
    'pressure)” and “hard (difficult)”.',
  english:
    'the English adjective alone, short, with commas between words for one sense (“comfortable, ' +
    'easy”). Add a few words in parentheses when the English alone could be taken for another ' +
    'quality (“hard (to the touch)”).',
  splitEnglish: '“thin (of a thing)”, since another word is for a person who is thin',
});

function plainRules(called: string): MeaningRules {
  return rulesWithoutPrepositions({
    called,
    droppedLabels: '“(literally)” and “(interrogative)”',
    combining:
      'Combine definitions into one meaning only when the same English says them both, like “how”, ' +
      'asked directly, and “how”, asked indirectly. Definitions stay apart when they need different ' +
      'English, like “before (earlier than)” and “in front of”.',
    english:
      'English that could stand in for the Hebrew in a sentence, short, with commas between words ' +
      'for one sense (“as usual, as always”). Where the dictionary only describes a use, give the ' +
      'English said in that use. Add a few words in parentheses when the English alone could ' +
      'be taken another way (“you’re welcome (after thanks)”).',
    splitEnglish: '“but (rather)”, since another word is for “but” in most sentences',
  });
}

export const MEANING_RULES: Record<PartOfSpeech, MeaningRules> = {
  verb: VERB_RULES,
  noun: NOUN_RULES,
  adjective: ADJECTIVE_RULES,
  adverb: plainRules('adverb'),
  preposition: plainRules('preposition'),
  phrase: plainRules('phrase'),
  other: plainRules('word'),
};
