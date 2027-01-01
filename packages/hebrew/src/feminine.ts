import { MEDIAL_BY_FINAL } from './final-letters.ts';
import { toReadingKey } from './spelling/pointed-text.ts';

/** How a feminine sounds different from its masculine, which makes it worth a card, as a tricky form. */
export type ChangedFeminine = 'first-vowel' | 'o-to-u';

/**
 * How the pointed `feminine` changes a vowel of the pointed `masculine`, beyond what its ending does to
 * most words, as in `גָּדוֹל` → `גְּדוֹלָה`. Only the first word counts, as in `plural.ts`. `undefined` too for
 * a feminine that is another word, as `אֵם` is for `אָב`, since a learner can't have expected it to sound
 * alike.
 */
export function changedFeminine({
  masculine,
  feminine,
}: {
  masculine: string;
  feminine: string;
}): ChangedFeminine | undefined {
  const from = firstWordLetters(masculine);
  const to = firstWordLetters(feminine);
  if (!addsOnlyAnEnding(from, to)) return undefined;
  if (from.some(({ points }, index) => hasO(points) && hasU(to[index]?.points ?? ''))) {
    return 'o-to-u';
  }
  const [first] = from;
  return first?.points.includes(SEGOL) && !E_SOUND_OR_NONE.test(to[0]?.points ?? '')
    ? 'first-vowel'
    : undefined;
}

const SEGOL = '\u05B6';

// A segol, a tsere and a hataf segol all sound like “e”, as in `שֶׁף` → `שֵׁפִית`. A sheva has no sound of
// its own, so the “e” is still the first vowel in `גֶּבֶר` → `גְּבֶרֶת`.
const E_SOUND_OR_NONE = /[\u05B6\u05B5\u05B1\u05B0]/;

// `toReadingKey` writes every “o” as a holam and every “u” as a qubuts, without their ו.
function hasO(points: string): boolean {
  return points.includes('\u05B9');
}

function hasU(points: string): boolean {
  return points.includes('\u05BB');
}

type Letter = { letter: string; points: string };

function firstWordLetters(pointed: string): Letter[] {
  const [word = ''] = toReadingKey(pointed).split(/[\s־]+/);
  return [...word.matchAll(/([א-ת])([^א-ת]*)/g)].map(([, letter = '', points = '']) => ({
    letter: MEDIAL_BY_FINAL[letter] ?? letter,
    points,
  }));
}

// The feminine's ending may replace the ה of a masculine like `יָפֶה`.
function addsOnlyAnEnding(masculine: readonly Letter[], feminine: readonly Letter[]): boolean {
  const stem = spelled(masculine).replace(/ה$/, '');
  const spelledFeminine = spelled(feminine);
  return spelledFeminine.startsWith(stem) && /^(ה|י?ת)$/.test(spelledFeminine.slice(stem.length));
}

function spelled(letters: readonly Letter[]): string {
  return letters.map(({ letter }) => letter).join('');
}
