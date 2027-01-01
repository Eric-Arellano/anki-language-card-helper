// Whether two notes share an English meaning, which is when a Writing card has to say
// which Hebrew word it wants.
//
// Meanings are compared sense by sense, and a sense as a whole: `to walk, go` lists two senses,
// and `car (formal register)` is a car. The deck writes meanings freely, so this reads the ways
// its old notes do, like `to speak / to talk`, `"here is"` and `interjection: correct`, and the ways
// Wiktionary does, like `Finite: having an end.`.
// *Rejected: sharing any one English word, because every `to …` verb would share `to`, and
// `to make up` isn't `to make`.*

// What a meaning adds about a sense: `car (formal)`, `car [formal]` or `car - formal`. Wiktionary
// nests parentheses, one level deep. A dash needs spaces around it, unlike the one in `T-shirt`, and
// its aside stops where the next sense starts.
const ASIDES = /\(((?:[^()]|\([^()]*\))*)\)|\[([^\]]*)\]|(?<=\S)\s+[-–—]\s+([^,;/]*)/g;

const LEADING_ASIDES = new RegExp(`^\\s*(?:(?:${ASIDES.source})\\s*)+`);

// Listed, because any other word before a colon is the sense itself, as in `carpenter: person
// skilled at carpentry`. The colon can also follow only an aside, as in `(historical): pioneer`.
const LABEL =
  /^(noun|verb|adjective|adverb|pronoun|preposition|conjunction|interjection|phrase)?\s*:/i;

// Not the colon in `12:00`.
const EXPLANATION = /:(\s.*)?$/s;

// The `to` of `to go`, not of `to me` or `to the left`.
const INFINITIVE = /^to (?!(the|an?|this|that|me|you|him|her|it|us|them|where|whom)\b)/i;

// Only between single words, as in `a road or street`. In `a broke or penniless person`, `broke`
// isn't a sense by itself.
const TWO_WORDS = /^((?:(?:to|an?|the) )?\S+) or ((?:(?:to|an?|the) )?\S+)$/i;

// Labels for how formal a word is.
const REGISTER = /\b(casual|colloquial|formal|informal|literary|neutral|poetic|slang|vulgar)\b/;

// All an aside says once it has only such labels, as in `more informal` or `neutral register`.
const BESIDE_REGISTER =
  /\b(and|less|more|mostly|often|or|register|slightly|somewhat|usually|very)\b/g;

type Sense = { text: string; key: string };

function sensesOf(meaning: string): Sense[] {
  const texts = meaning
    .replace(ASIDES, ' ')
    .replace(/["“”]/g, '')
    .trim()
    .replace(LABEL, '')
    .replace(EXPLANATION, '')
    .split(/[,;/](?:\s*or\s)?/)
    .map(tidySpaces)
    .flatMap((sense) => TWO_WORDS.exec(sense)?.slice(1) ?? [sense])
    .filter((sense) => keyOf(sense) !== '');
  const listsVerbs = INFINITIVE.test(texts[0] ?? '');
  return texts
    .map((text) => (listsVerbs && !/^to /i.test(text) ? `to ${text}` : text))
    .map((text) => ({ text, key: keyOf(text) }));
}

// An aside leaves a space before the stop in `To know (a fact).`
function tidySpaces(sense: string): string {
  return sense
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ (?=[.!?]+$)/, '');
}

function keyOf(sense: string): string {
  return withoutArticleOrStop(sense).toLowerCase();
}

function withoutArticleOrStop(sense: string): string {
  return sense.replace(/[.!?]+$/, '').replace(/^(a|an|the) /i, '');
}

/**
 * Each sense a definition lists, as `senseKeys` gives it but with its capitals, as in `Libyan`. A
 * verb's `to` has none, though many definitions start with `To`.
 */
export function sensesAsWritten(definition: string): string[] {
  return sensesOf(definition).map(({ text }) =>
    withoutArticleOrStop(text).replace(INFINITIVE, 'to '),
  );
}

/** Each sense the meanings list, lowercase and without an article, once. A verb's has its `to`. */
export function senseKeys(meanings: readonly string[]): string[] {
  return [...new Set(meanings.flatMap(sensesOf).map((sense) => sense.key))];
}

// Stands in for each character of an aside, so that nothing inside one reads as the end of a sense.
const MASK = '\uFFFC';

// An aside after a Hebrew word is about that word, as in `blue, a darker shade than תְּכֵלֶת (tchélet)`.
const ENDS_IN_HEBREW = /[\u0590-\u05FF]$/;

/**
 * `meaning` with `reword` applied to its first sense, and its other senses left out. Labels, asides and
 * an explanation stay where they were, since they may be all that tells two words apart: `(colloquial)
 * car`, or `time: an instance`. The first sense keeps its own asides, or else those that end the list,
 * which may be about every sense, as in `infant, baby (male)`, unless they follow a Hebrew word.
 */
export function rewordFirstSense(meaning: string, reword: (sense: string) => string): string {
  const text = tidySpaces(meaning).replace(/\.$/, '');
  const masked = text.replace(ASIDES, (aside) => MASK.repeat(aside.length));
  const unlabeled = masked
    .replace(/^[\uFFFC\s]+/, '')
    .replace(LABEL, '')
    .replace(/^[\uFFFC\s]+/, '');
  const start = masked.length - unlabeled.length;
  const explanationAt = EXPLANATION.exec(unlabeled)?.index ?? unlabeled.length;
  const senses = unlabeled.slice(0, explanationAt);
  const [first = ''] = senses.split(/[,;/]/);
  const sense = text.slice(start, start + withoutLastAsides(first).length);
  if (sense === '') return text;

  const asides = (ENDS_IN_HEBREW.test(withoutLastAsides(senses)) ? [first] : [first, senses])
    .map((part) => text.slice(start + withoutLastAsides(part).length, start + part.length).trim())
    .find((found) => found !== '');
  const reworded = reword(TWO_WORDS.exec(sense)?.[1] ?? sense);
  return (
    [text.slice(0, start).trim(), reworded, asides].filter(Boolean).join(' ') +
    text.slice(start + explanationAt)
  );
}

function withoutLastAsides(masked: string): string {
  return masked.replace(/[\uFFFC\s]+$/, '');
}

// Few enough words to be another way to say the sense, as in `hard (difficult)`, not an explanation of
// it, as in `year (the time it takes for the Earth to …)`.
const MAX_WORDS_IN_SYNONYM = 2;

/**
 * What a definition mentions beside its senses, as keys like theirs: the last word of a longer sense,
 * as in `medical doctor`, and a short aside, as in `hard (difficult)`. An aside that starts the
 * definition is a label, like `(colloquial)`.
 */
export function mentionedKeys(definition: string): string[] {
  const senses = senseKeys([definition]);
  const lastWords = senses.flatMap((key) => {
    const words = key.replace(INFINITIVE, '').split(' ');
    return words.length > 1 ? words.slice(-1) : [];
  });
  const asides = senseKeys(asidesOf(definition.replace(LEADING_ASIDES, ''))).filter(
    (key) => key.split(' ').length <= MAX_WORDS_IN_SYNONYM,
  );
  return [...new Set([...lastWords, ...asides])].filter((key) => !senses.includes(key));
}

/** The senses of `ours` that `theirs` lists too, as `ours` writes them, each verb with its `to`. */
export function sharedSenses(ours: readonly string[], theirs: readonly string[]): string[] {
  const theirKeys = senseKeys(theirs);
  return ours
    .flatMap(sensesOf)
    .filter((sense) => theirKeys.includes(sense.key))
    .filter((sense, index, shared) => shared.findIndex(({ key }) => key === sense.key) === index)
    .map((sense) => sense.text);
}

function asidesOf(meaning: string): string[] {
  return [...meaning.matchAll(ASIDES)]
    .map(([, round, square, dashed]) =>
      (round ?? square ?? dashed ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(),
    )
    .filter((aside) => aside !== '');
}

function asidesBesideSense(meanings: readonly string[], key: string): string[] {
  return meanings.filter((meaning) => senseKeys([meaning]).includes(key)).flatMap(asidesOf);
}

// `formal`, but not `formal clothes`.
function saysOnlyRegister(aside: string): boolean {
  const rest = aside.replace(new RegExp(REGISTER, 'g'), '').replace(BESIDE_REGISTER, '');
  return REGISTER.test(aside) && /^[\s,;/]*$/.test(rest);
}

/**
 * Whether, for every sense both list, `ours` has an aside that `theirs` lacks or words differently,
 * as `boat (small)` does beside `boat` or `boat (large)`. Only the learner can say if it is enough.
 * An aside that says only the register, as in `car (formal)`, never is, since both words are still
 * right.
 */
export function asidesTellApart(ours: readonly string[], theirs: readonly string[]): boolean {
  const theirKeys = senseKeys(theirs);
  const sharedKeys = senseKeys(ours).filter((key) => theirKeys.includes(key));
  return sharedKeys.every((key) => {
    const theirAsides = asidesBesideSense(theirs, key);
    return asidesBesideSense(ours, key).some(
      (aside) => !saysOnlyRegister(aside) && !theirAsides.includes(aside),
    );
  });
}
