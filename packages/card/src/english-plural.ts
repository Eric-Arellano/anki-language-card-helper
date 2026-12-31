// A rough English plural, for a prompt the human reviews before saving, so it needs to be right
// only most of the time. *Rejected: a pluralization package, to keep dependencies out.*

const IRREGULAR: Readonly<Record<string, string>> = {
  man: 'men',
  woman: 'women',
  child: 'children',
  person: 'people',
  foot: 'feet',
  tooth: 'teeth',
  goose: 'geese',
  mouse: 'mice',
  ox: 'oxen',
  fish: 'fish',
  sheep: 'sheep',
  deer: 'deer',
  knife: 'knives',
  wife: 'wives',
  life: 'lives',
  leaf: 'leaves',
  loaf: 'loaves',
  half: 'halves',
  wolf: 'wolves',
  shelf: 'shelves',
  thief: 'thieves',
  calf: 'calves',
  potato: 'potatoes',
  tomato: 'tomatoes',
  hero: 'heroes',
  echo: 'echoes',
};

function pluralWord(word: string): string {
  const lower = word.toLowerCase();
  const irregular = IRREGULAR[lower];
  if (irregular !== undefined) return word[0] + irregular.slice(1);
  // policeman, but not human.
  if (lower.endsWith('man') && lower !== 'human') return `${word.slice(0, -3)}men`;
  if (/(s|x|z|ch|sh)$/.test(lower)) return `${word}es`;
  if (/[^aeiou]y$/.test(lower)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

/** What `word` may be the plural of, by its spelling alone: `shoes` → `shoe`, `cities` → `citie`, `city`. */
export function englishSingulars(word: string): string[] {
  const irregular = Object.keys(IRREGULAR).filter((singular) => IRREGULAR[singular] === word);
  const regular = [
    word.replace(/s$/, ''),
    word.replace(/es$/, ''),
    word.replace(/ies$/, 'y'),
    word.replace(/men$/, 'man'),
  ].filter((singular) => singular !== '' && pluralWord(singular) === word);
  return [...new Set([...irregular, ...regular])].filter((singular) => singular !== word);
}

// The last word of a noun phrase is its head, except before “of”: “piece of cake”.
function pluralPhrase(phrase: string): string {
  const words = phrase.replace(/^(a|an|the) /i, '').split(' ');
  const of = words.indexOf('of');
  const head = of > 0 ? of - 1 : words.length - 1;
  return words.map((word, index) => (index === head ? pluralWord(word) : word)).join(' ');
}

// Wiktionary nests parentheses, one level deep. The last may still be being typed.
const BRACKETS = /\((?:[^()]|\([^()]*\))*\)?/g;

/**
 * The first synonym in `meaning`, plural, with the meaning's first brackets, which say something of
 * every synonym: “table, desk (furniture)” → “tables (furniture)”.
 */
export function englishPlural(meaning: string): string {
  const [brackets] = meaning.match(BRACKETS) ?? [];
  const synonym = meaning
    .replace(BRACKETS, ' ')
    .split(/[,;/]/)
    .map((text) => text.replace(/\s+/g, ' ').trim().replace(/\.$/, ''))
    .find((text) => text !== '');
  if (synonym === undefined) return meaning.trim();
  return brackets === undefined ? pluralPhrase(synonym) : `${pluralPhrase(synonym)} ${brackets}`;
}
