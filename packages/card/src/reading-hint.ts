// Drafts the hint on the front of a Reading card, which says which of the words with that spelling
// it asks for. The card asks for the English, so the hint says what the word is not.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { sensesAsWritten } from '@anki-hebrew/dictionary/senses.ts';
import type { Homograph, HomographSearch } from './checks/homographs.ts';

// Long enough for nearly every sense, and short enough to read at a glance on a phone.
const MAX_QUOTE_LENGTH = 30;

// Any other part of speech goes unnamed: Wiktionary's particles and interjections have no name that
// a learner would use, and “not “mouth”” tells `פה`, “here”, apart better than “an adverb” does.
const NAMES: Partial<Record<PartOfSpeech, string>> = {
  noun: 'a noun',
  verb: 'a verb',
  adjective: 'an adjective',
};

/**
 * What to say on the card of a word that is a `partOfSpeech`, like “a noun, not “barber” or
 * “border””. `undefined` when its spelling has no other reading.
 */
// *Rejected: always quoting the English, because a noun and a verb spelled alike often share a root,
// so `גשר`, “bridge”, would say “not “to construct a bridge””.*
export function draftReadingHint(
  partOfSpeech: PartOfSpeech,
  { ownPartsOfSpeech, homographs }: HomographSearch,
): string | undefined {
  if (homographs.length === 0) return undefined;

  const ownName = NAMES[partOfSpeech];
  // Saying “a noun” rules out no adjective when the word itself is both.
  function isRuledOut(other: Homograph): boolean {
    return (
      ownName !== undefined &&
      NAMES[other.partOfSpeech] !== undefined &&
      other.partOfSpeech !== partOfSpeech &&
      !ownPartsOfSpeech.includes(other.partOfSpeech)
    );
  }

  const ruledOut = homographs.filter(isRuledOut);
  const quoted = homographs.filter((other) => !isRuledOut(other));
  const others =
    quoted.length === 0
      ? ruledOut.flatMap((other) => NAMES[other.partOfSpeech] ?? [])
      : quoted.map((other) => `“${quoteFrom(other.definitions)}”`);
  const not = `not ${listWithOr([...new Set(others)])}`;
  return ruledOut.length === 0 ? not : `${ownName}, ${not}`;
}

function quoteFrom(definitions: readonly string[]): string {
  const senses = definitions.flatMap(sensesAsWritten);
  const short = senses.find(
    (sense) => sense.length <= MAX_QUOTE_LENGTH && !/\p{Script=Hebrew}/u.test(sense),
  );
  return short ?? senses[0] ?? definitions.join('; ');
}

function listWithOr(items: readonly string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;
}
