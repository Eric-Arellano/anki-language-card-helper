import { examplesRequest } from '@anki-hebrew/card/ai/examples-request.ts';
import type { ExamplesRequest } from '@anki-hebrew/card/ai/requests.ts';
import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import { type CardInputsDraft, emptyInputsDraft } from '@anki-hebrew/card/inputs.ts';
import type { Meaning } from '@anki-hebrew/card/meanings/line.ts';
import type { Gender } from '@anki-hebrew/hebrew/gender.ts';

export type ExamplesCase = { name: string; inputs: CardInputsDraft; request: ExamplesRequest };

// A verb's meanings are given with their prepositions, and any other word's as its English alone.
function word(
  word: string,
  wordPointed: string,
  partOfSpeech: ExamplesRequest['partOfSpeech'],
  meaningLines: (string | Meaning)[],
  // A verb's root finds it conjugated in an example.
  {
    gender,
    plural = '',
    feminine = '',
    root = '',
  }: { gender?: Gender; plural?: string; feminine?: string; root?: string } = {},
  examples: Example[] = [],
): ExamplesCase {
  const blank = emptyInputsDraft();
  const inputs = {
    ...blank,
    word,
    wordPointed,
    partOfSpeech,
    meanings: meaningLines.map((meaning) =>
      typeof meaning === 'string' ? { english: meaning } : meaning,
    ),
    root,
    noun: { ...blank.noun, gender, plural },
    adjective: { ...blank.adjective, feminine },
  };
  return {
    name: examples.length === 0 ? word : `${word}, adding to its examples`,
    inputs,
    request: examplesRequest({ inputs, edits: emptyCardDraft().edits, examples }, partOfSpeech),
  };
}

export const EXAMPLES_CASES: ExamplesCase[] = [
  word('לחכות', 'לְחַכּוֹת', 'verb', [{ english: 'to wait (for)', preposition: 'ל' }], {
    root: 'ח־כ־ה',
  }),
  word(
    'להתקשר',
    'לְהִתְקַשֵּׁר',
    'verb',
    [
      { english: 'to call (on the phone)', preposition: 'ל' },
      { english: 'to become attached', preposition: 'ל' },
    ],
    { root: 'ק־ש־ר' },
  ),
  word('להצליח', 'לְהַצְלִיחַ', 'verb', [{ english: 'to succeed', preposition: 'none' }], {
    root: 'צ־ל־ח',
  }),
  word(
    'לשמור',
    'לִשְׁמֹר',
    'verb',
    [
      { english: 'to keep', preposition: 'את' },
      { english: 'to guard, look after', preposition: 'על' },
    ],
    { root: 'ש־מ־ר' },
  ),
  word(
    'לדבר',
    'לְדַבֵּר',
    'verb',
    [
      { english: 'to talk with', preposition: 'עם' },
      { english: 'to talk about', preposition: 'על' },
      { english: 'to speak (a language)', preposition: 'none' },
    ],
    { root: 'ד־ב־ר' },
  ),
  // More lines than the old cap of four examples, two of them sharing a preposition.
  word(
    'לקרוא',
    'לִקְרֹא',
    'verb',
    [
      { english: 'to read', preposition: 'את' },
      { english: 'to read about', preposition: 'על' },
      { english: 'to call (someone)', preposition: 'ל' },
      { english: 'to name, call (someone something)', preposition: 'ל' },
      { english: 'to call out, shout', preposition: 'none' },
    ],
    { root: 'ק־ר־א' },
  ),
  word('ספר', 'סֵפֶר', 'noun', ['book'], { gender: 'm', plural: 'סְפָרִים' }),
  word('עיר', 'עִיר', 'noun', ['city'], { gender: 'f', plural: 'עָרִים' }),
  word('ילדה', 'יַלְדָּה', 'noun', ['girl', 'daughter'], { gender: 'f', plural: 'יְלָדוֹת' }),
  word('שמח', 'שָׂמֵחַ', 'adjective', ['happy, glad'], { feminine: 'שְׂמֵחָה' }),
  word('כבר', 'כְּבָר', 'adverb', ['already']),
  // One meaning of the two has an example.
  word('ילדה', 'יַלְדָּה', 'noun', ['girl', 'daughter'], { gender: 'f', plural: 'יְלָדוֹת' }, [
    { hebrew: 'הילדה קוראת ספר.', english: 'The girl is reading a book.' },
  ]),
];
