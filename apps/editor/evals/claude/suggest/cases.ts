import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Meaning } from '@anki-hebrew/card/meanings/line.ts';

// A verb's meanings are given with their prepositions, and any other word's as its English alone.
function word(
  word: string,
  pointed: string,
  partOfSpeech: SuggestRequest['partOfSpeech'],
  meaningLines: (string | Meaning)[],
  forms: SuggestRequest['forms'] = [],
  examples: SuggestRequest['examples'] = [],
): SuggestRequest {
  const meanings = meaningLines.map((meaning) =>
    typeof meaning === 'string' ? { english: meaning } : meaning,
  );
  return { word, pointed, partOfSpeech, meanings, forms, examples };
}

// Nothing here has one right answer, so what Claude writes is printed to read.
export const SUGGEST_CASES: SuggestRequest[] = [
  word('לחכות', 'לְחַכּוֹת', 'verb', [{ english: 'to wait (for)', preposition: 'ל' }]),
  word('להתקשר', 'לְהִתְקַשֵּׁר', 'verb', [
    { english: 'to call (on the phone)', preposition: 'ל' },
    { english: 'to become attached', preposition: 'ל' },
  ]),
  word('להצליח', 'לְהַצְלִיחַ', 'verb', [{ english: 'to succeed', preposition: 'none' }]),
  word('לשמור', 'לִשְׁמֹר', 'verb', [
    { english: 'to keep', preposition: 'את' },
    { english: 'to guard, look after', preposition: 'על' },
  ]),
  word('לדבר', 'לְדַבֵּר', 'verb', [
    { english: 'to talk with', preposition: 'עם' },
    { english: 'to talk about', preposition: 'על' },
    { english: 'to speak (a language)', preposition: 'none' },
  ]),
  // More lines than the old cap of four examples, two of them sharing a preposition.
  word('לקרוא', 'לִקְרֹא', 'verb', [
    { english: 'to read', preposition: 'את' },
    { english: 'to read about', preposition: 'על' },
    { english: 'to call (someone)', preposition: 'ל' },
    { english: 'to name, call (someone something)', preposition: 'ל' },
    { english: 'to call out, shout', preposition: 'none' },
  ]),
  word('ספר', 'סֵפֶר', 'noun', ['book'], [{ label: 'plural', form: 'סְפָרִים' }]),
  word('עיר', 'עִיר', 'noun', ['city'], [{ label: 'plural', form: 'עָרִים' }]),
  word('ילדה', 'יַלְדָּה', 'noun', ['girl', 'daughter'], [{ label: 'plural', form: 'יְלָדוֹת' }]),
  word('שמח', 'שָׂמֵחַ', 'adjective', ['happy, glad'], [{ label: 'feminine', form: 'שְׂמֵחָה' }]),
  word('כבר', 'כְּבָר', 'adverb', ['already']),
  // To add to: one meaning of the two has an example.
  word(
    'ילדה',
    'יַלְדָּה',
    'noun',
    ['girl', 'daughter'],
    [{ label: 'plural', form: 'יְלָדוֹת' }],
    [{ hebrew: 'הילדה קוראת ספר.', english: 'The girl is reading a book.' }],
  ),
];
