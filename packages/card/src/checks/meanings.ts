// Whether two notes share an English meaning, which is when a Writing card needs a hint to say
// which Hebrew word it wants.
//
// Meanings are compared sense by sense, and a sense as a whole: `to walk, go` lists two senses,
// and `car (formal register)` is a car. The deck writes meanings freely, so this reads the ways
// its old notes do: `to speak / to talk`, `"here is"`, `interjection: correct`.
// *Rejected: sharing any one English word, because every `to …` verb would share `to`, and
// `to make up` isn't `to make`.*

const BRACKETS = /\(([^)]*)\)/g;

type Sense = { text: string; key: string };

function sensesOf(meaning: string): Sense[] {
  return meaning
    .replace(BRACKETS, ' ')
    .replace(/["“”]/g, '')
    .replace(/^[a-z]+:/i, '')
    .split(/[,;/]/)
    .map((sense) => {
      const text = sense.replace(/\s+/g, ' ').trim();
      const key = text
        .toLowerCase()
        .replace(/[.!?]+$/, '')
        .replace(/^(a|an|the) /, '');
      return { text, key };
    })
    .filter((sense) => sense.key !== '');
}

/** Each sense the meanings list, lowercase and without an article, once. */
export function senseKeys(meanings: readonly string[]): string[] {
  return [...new Set(meanings.flatMap(sensesOf).map((sense) => sense.key))];
}

/** The senses of `ours` that `theirs` lists too, as `ours` writes them. */
export function sharedSenses(ours: readonly string[], theirs: readonly string[]): string[] {
  const theirKeys = senseKeys(theirs);
  return ours
    .flatMap(sensesOf)
    .filter((sense) => theirKeys.includes(sense.key))
    .filter((sense, index, shared) => shared.findIndex(({ key }) => key === sense.key) === index)
    .map((sense) => sense.text);
}

function bracketsOf(meaning: string): string[] {
  return [...meaning.matchAll(BRACKETS)]
    .map(([, inside = '']) => inside.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase())
    .filter((inside) => inside !== '');
}

function bracketsBesideSense(meanings: readonly string[], key: string): string[] {
  return meanings.filter((meaning) => senseKeys([meaning]).includes(key)).flatMap(bracketsOf);
}

/**
 * Whether, for every sense both list, `ours` has brackets that `theirs` lacks or words differently,
 * as `car (formal)` does beside `car` or `car (slang)`. Only a human can say if they are enough.
 */
export function bracketsTellApart(ours: readonly string[], theirs: readonly string[]): boolean {
  return senseKeys(sharedSenses(ours, theirs)).every((key) => {
    const theirBrackets = bracketsBesideSense(theirs, key);
    return bracketsBesideSense(ours, key).some((inside) => !theirBrackets.includes(inside));
  });
}
