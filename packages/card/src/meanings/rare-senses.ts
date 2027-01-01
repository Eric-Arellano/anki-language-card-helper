// Wiktionary's labels for Hebrew of another era, and for words that few people say today. An older
// era's label doesn't count beside “Modern Israeli”, as in “(Medieval, Modern Israeli) France”.
// Slang and formal words are neither, since a learner meets both.
const OLDER_HEBREW = /\b(biblical|hapax legomenon|medieval|mishnaic|rabbinic|talmud(ic)?)\b/i;
const SELDOM_SAID = /\b(archaic|dated|flowery|literary|obsolete|poetic|rare|uncommon)\b/i;

export function isRareSense(english: string): boolean {
  const label = /^\(([^)]*)\)/.exec(english)?.[1] ?? '';
  return SELDOM_SAID.test(label) || (OLDER_HEBREW.test(label) && !/modern israeli/i.test(label));
}

/** Those of `meanings` that aren't rare senses. */
export function everydayMeanings(meanings: readonly string[]): string[] {
  return meanings.filter((english) => !isRareSense(english));
}

// *Rejected: starting with nothing on the card, because adding each one is tedious.*
/** Which of these meanings start on the card: all but the rare senses, or all if every one is rare. */
export function startingMeanings(meanings: readonly string[]): ReadonlySet<string> {
  const everyday = everydayMeanings(meanings);
  return new Set(everyday.length === 0 ? meanings : everyday);
}

/** Whether a word with these meanings is rare itself, since every one of them is. */
export function isRareWord(meanings: readonly string[]): boolean {
  return meanings.length > 0 && everydayMeanings(meanings).length === 0;
}
