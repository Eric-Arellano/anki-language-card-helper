import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Meaning } from '@anki-hebrew/card/meanings/line.ts';
import type { Homograph } from '#lib/ai/homographs.ts';
import { SEFER_HOMOGRAPHS } from '../homographs.ts';

/**
 * A word to suggest for. Only its writing hint is graded, where `writingHint` says
 * whether a right answer writes one; the rest is printed to read.
 */
export type SuggestCase = {
  request: SuggestRequest;
  homographs: Homograph[];
  writingHint?: 'blank' | 'written';
};

// A verb's meanings are given with their prepositions, and any other word's as its English alone.
function word(
  word: string,
  pointed: string,
  partOfSpeech: SuggestRequest['partOfSpeech'],
  meaningLines: (string | Meaning)[],
  forms: SuggestRequest['forms'] = [],
  homographs: Homograph[] = [],
): SuggestCase {
  const meanings = meaningLines.map((meaning) =>
    typeof meaning === 'string' ? { english: meaning } : meaning,
  );
  return {
    request: { word, pointed, partOfSpeech, meanings, forms },
    homographs,
  };
}

// What a right writing hint is, for a case where it is clear: blank when no other common
// Hebrew word is a natural answer for the meanings, or when the meanings already tell them apart.
function expecting(writingHint: 'blank' | 'written', suggestCase: SuggestCase): SuggestCase {
  return { ...suggestCase, writingHint };
}

export const SUGGEST_CASES: SuggestCase[] = [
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
  word('ספר', 'סֵפֶר', 'noun', ['book'], [{ label: 'plural', form: 'סְפָרִים' }], SEFER_HOMOGRAPHS),
  word('עיר', 'עִיר', 'noun', ['city'], [{ label: 'plural', form: 'עָרִים' }]),
  // A homograph pointed just like the word, and another word's alternative spelling.
  word(
    'פרה',
    'פָּרָה',
    'noun',
    ['cow'],
    [{ label: 'plural', form: 'פָּרוֹת' }],
    [
      {
        pointed: 'פָּרָה',
        partOfSpeech: 'verb',
        definitions: [
          '(poetic, biblical) to bear fruit, be fruitful',
          '(figuratively, biblical) to procreate, multiply, increase',
        ],
      },
      {
        pointed: 'פֶּרֶה',
        partOfSpeech: 'noun',
        definitions: [
          'wild ass (primarily Equus hemionus)',
          '(Biblical, figuratively) someone living in the wild as an animal does',
          '(as a modifier) wild, untamed',
        ],
      },
    ],
  ),
  word('ילדה', 'יַלְדָּה', 'noun', ['girl', 'daughter'], [{ label: 'plural', form: 'יְלָדוֹת' }]),
  word('שמח', 'שָׂמֵחַ', 'adjective', ['happy, glad'], [{ label: 'feminine', form: 'שְׂמֵחָה' }]),
  word('כבר', 'כְּבָר', 'adverb', ['already']),
  // The meanings of these are the human's, from their own notes.
  expecting(
    'blank',
    word(
      'חבר',
      'חָבֵר',
      'noun',
      ['friend', 'companion', 'boyfriend / girlfriend'],
      [{ label: 'plural', form: 'חֲבֵרִים' }],
    ),
  ),
  expecting('blank', word('כלב', 'כֶּלֶב', 'noun', ['dog'], [{ label: 'plural', form: 'כְּלָבִים' }])),
  expecting('blank', word('בנק', 'בַּנְק', 'noun', ['bank (finances)'])),
  expecting('blank', word('מכונית', 'מְכוֹנִית', 'noun', ['car (formal)'])),
  expecting('blank', word('בית', 'בַּיִת', 'noun', ['house', '(poetry) stanza', '(music) verse'])),
  expecting('blank', word('עכשיו', 'עַכְשָׁו', 'adverb', ['now'])),
  expecting(
    'blank',
    word('אח', 'אָח', 'noun', ['brother', 'nurse (male)'], [{ label: 'plural', form: 'אַחִים' }]),
  ),
  expecting('written', word('איפה', 'אֵיפֹה', 'adverb', ['where'])),
  expecting(
    'written',
    word('לבוא', 'לָבוֹא', 'verb', [
      { english: 'to come', preposition: 'none' },
      { english: 'to come to (a place, event)', preposition: 'ל' },
      { english: 'to come from (a place)', preposition: 'מ' },
    ]),
  ),
  expecting('written', word('לשאול', 'לִשְׁאֹל', 'verb', [{ english: 'to ask', preposition: 'את' }])),
  expecting(
    'written',
    word('זקן', 'זָקֵן', 'adjective', ['old'], [{ label: 'feminine', form: 'זְקֵנָה' }]),
  ),
];
