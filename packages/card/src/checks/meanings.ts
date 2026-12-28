// Whether two notes share an English meaning, which is when a Writing card needs a hint to say
// which Hebrew word it wants.
//
// Meanings are compared sense by sense, and a sense as a whole: `to walk, go` lists two senses,
// and `car (formal register)` is a car. The deck writes meanings freely, so this reads the ways
// its old notes do: `to speak / to talk`, `"here is"`, `interjection: correct`.
// *Rejected: sharing any one English word, because every `to …` verb would share `to`, and
// `to make up` isn't `to make`.*

// What a meaning adds about a sense: `car (formal)`, `car [formal]` or `car - formal`. A dash needs
// spaces around it, unlike the one in `T-shirt`, and its aside stops where the next sense starts.
const ASIDES = /\(([^)]*)\)|\[([^\]]*)\]|(?<=\S)\s+[-–—]\s+([^,;/]*)/g;

type Sense = { text: string; key: string };

function sensesOf(meaning: string): Sense[] {
  return meaning
    .replace(ASIDES, ' ')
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

/**
 * Whether, for every sense both list, `ours` has an aside that `theirs` lacks or words differently,
 * as `car (formal)` does beside `car` or `car (slang)`. Only a human can say if it is enough.
 */
export function asidesTellApart(ours: readonly string[], theirs: readonly string[]): boolean {
  return senseKeys(sharedSenses(ours, theirs)).every((key) => {
    const theirAsides = asidesBesideSense(theirs, key);
    return asidesBesideSense(ours, key).some((aside) => !theirAsides.includes(aside));
  });
}
