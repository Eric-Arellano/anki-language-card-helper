import { textToAnkiFieldHtml } from '@anki-hebrew/anki/html.ts';
import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import { withoutTrailingMaqaf } from '@anki-hebrew/hebrew/preposition.ts';
import type { CardInputs } from '../inputs.ts';
import { meaningsToAnkiFieldHtml } from '../meanings/html.ts';
import type { OtherWords } from '../meanings/other-words.ts';
import { composeAdjectiveFields } from '../parts-of-speech/adjective.ts';
import { composeNounFields } from '../parts-of-speech/noun.ts';
import { composeVerbFields } from '../parts-of-speech/verb.ts';

/** Every field the editor can fill from `inputs`, as Anki field HTML, naming `otherWords`. */
export function composeFields(inputs: CardInputs, otherWords?: OtherWords): FieldValues {
  const word = textToAnkiFieldHtml(inputs.word.trim());
  const wordPointed = textToAnkiFieldHtml(inputs.wordPointed.trim());
  const shared = {
    // What the learner typed, never derived from the pointed form: `דִּבֵּר` strips to `דבר`, not
    // `דיבר`.
    word,
    partOfSpeech: inputs.partOfSpeech,
    wordPointed,
    // The answer with niqqud, which a noun and a verb add to.
    answerPointed: wordPointed,
    meanings: meaningsToAnkiFieldHtml(inputs.meanings, otherWords),
  };
  switch (inputs.partOfSpeech) {
    case 'noun':
      return { ...shared, root: inputs.root, ...composeNounFields(word, wordPointed, inputs.noun) };
    case 'verb':
      return { ...shared, root: inputs.root, ...composeVerbFields(word, wordPointed, inputs.verb) };
    case 'adjective':
      return { ...shared, root: inputs.root, ...composeAdjectiveFields(word, inputs.adjective) };
    case 'preposition':
      return { ...shared, answer: withoutTrailingMaqaf(word) };
    case 'adverb':
    case 'phrase':
    case 'other':
      return { ...shared, answer: word };
  }
}
