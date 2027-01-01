// A note's fields as the editor holds them: composition run backwards, with each reader beside the
// writer it undoes. Every value loads as the note holds it, right or wrong. The one old
// format recognized is the abbreviated labels in `Forms`. What no input can hold, like a `Forms`
// line with a label none has, is left for the review before a save to show.

import { ankiFieldHtmlToText, ankiFieldHtmlToTextarea } from '@anki-hebrew/anki/html.ts';
import { soundsInAnkiField, splitImages } from '@anki-hebrew/anki/media.ts';
import {
  type FieldKey,
  fromAnkiFields,
  TRICKY_FORM_FIELDS,
  type TrickyFormFields,
} from '@anki-hebrew/anki/note-type.ts';
import { toBinyan } from '@anki-hebrew/hebrew/binyan.ts';
import { GENDERS } from '@anki-hebrew/hebrew/gender.ts';
import { PARTS_OF_SPEECH } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { StoredAttachment } from '../attachments.ts';
import type { CardDraft, Recordings } from '../draft.ts';
import { examplesFromHtml } from '../examples.ts';
import { recordedFormNamedBy } from '../forvo-filename.ts';
import { type CardInputsDraft, holdsVerbPast } from '../inputs.ts';
import { meaningsFromHtml } from '../meanings/html.ts';
import { blankMeaning } from '../meanings/line.ts';
import { adjectiveInputsFrom } from '../parts-of-speech/adjective.ts';
import { formsByLabel } from '../parts-of-speech/forms.ts';
import { nounDraftFrom } from '../parts-of-speech/noun.ts';
import { verbDraftFrom } from '../parts-of-speech/verb.ts';
import type { TrickyForm } from '../tricky-forms.ts';
import { SHOWN_FIELDS } from './shown-fields.ts';

type ChipInput = 'partOfSpeech' | 'gender' | 'binyan';

/** What the note holds for each input it fills with a value no chip offers, which stays unchosen. */
export type UnofferedValues = Partial<Record<ChipInput, string>>;

export type NoteDraft = CardDraft & { unoffered: UnofferedValues };

type ChipReading<T> = { value: T | undefined; unoffered: string | undefined };

function readChip<T>(text: string, toValue: (text: string) => T | undefined): ChipReading<T> {
  const value = text === '' ? undefined : toValue(text);
  return { value, unoffered: text !== '' && value === undefined ? text : undefined };
}

function oneOf<T extends string>(values: readonly T[]): (text: string) => T | undefined {
  return (text) => values.find((value) => value === text);
}

// Anki's editor keeps some spaces as `&nbsp;`, which `\s` matches.
function spaceSeparated(text: string): string[] {
  const trimmed = text.trim();
  return trimmed === '' ? [] : trimmed.split(/\s+/);
}

// What composition wrote after the word in an answer: a noun's `טוב`, or a verb's past.
// `undefined` for a blank answer, and one that doesn't start with the word, which composition
// didn't write. Only the comparison is NFC-normalized: the ending comes back as the note spells
// it, since a pointed past is shown exactly as its source has it.
function afterWord(word: string, answer: string): string | undefined {
  const answerWords = spaceSeparated(answer);
  if (answerWords.length === 0) return undefined;
  const wordWords = spaceSeparated(word);
  const startsWithWord = wordWords.every(
    (wordWord, index) => answerWords[index]?.normalize('NFC') === wordWord.normalize('NFC'),
  );
  return startsWithWord ? answerWords.slice(wordWords.length).join(' ') : undefined;
}

function stored(filename: string): StoredAttachment {
  return { kind: 'stored', filename };
}

// Anki names a file after its hash too when the media folder holds another under its name.
const ANKI_HASH = /-[0-9a-f]{40}(?=\.mp3$)/;

type Spellings = { word: string; verbPast: string | undefined };

function isNamedForPast(filename: string, { word, verbPast }: Spellings): boolean {
  if (verbPast === undefined) return false;
  const form = recordedFormNamedBy(filename.replace(ANKI_HASH, ''), [
    { form: 'word', spelling: word },
    { form: 'verbPast', spelling: verbPast },
  ]);
  return form === 'verbPast';
}

// `Audio` holds the word's recording, then a verb's past's. A verb may have the past's alone, which
// only a Forvo download's name tells apart, and otherwise loads as the word's. A field naming more
// than the note has forms for fills none, since which is which would be a guess.
function recordingsFrom(sounds: readonly string[], spellings: Spellings): Recordings {
  const [first, second, ...others] = sounds;
  const tooMany = others.length > 0 || (second !== undefined && spellings.verbPast === undefined);
  if (first === undefined || tooMany) return { word: undefined, verbPast: undefined };
  if (second === undefined && isNamedForPast(first, spellings)) {
    return { word: undefined, verbPast: stored(first) };
  }
  return { word: stored(first), verbPast: second === undefined ? undefined : stored(second) };
}

const TEXTAREA_FIELDS = SHOWN_FIELDS.filter((field) => field !== 'examples');

/** Everything the editor holds for a note, from its fields keyed by Anki name. */
export function draftFromNote(ankiFields: Readonly<Record<string, string>>): NoteDraft {
  const fields = fromAnkiFields(ankiFields);
  function html(key: FieldKey): string {
    return fields[key] ?? '';
  }
  function text(key: FieldKey): string {
    return ankiFieldHtmlToText(html(key));
  }
  function imagesIn(key: FieldKey): StoredAttachment[] {
    return splitImages(html(key)).images.map(stored);
  }
  function trickyForm({ prompt, answer }: TrickyFormFields): TrickyForm {
    return {
      prompt: ankiFieldHtmlToTextarea(splitImages(html(prompt)).text),
      answer: ankiFieldHtmlToTextarea(html(answer)),
      images: imagesIn(prompt),
    };
  }

  const word = text('word');
  const wordPointed = text('wordPointed');
  const ending = afterWord(word, text('answer'));
  const forms = formsByLabel(html('forms'));
  const chips = {
    partOfSpeech: readChip(text('partOfSpeech'), oneOf(PARTS_OF_SPEECH)),
    gender: readChip(text('gender'), oneOf(GENDERS)),
    binyan: readChip(text('binyan'), toBinyan),
  };
  const meanings = meaningsFromHtml(html('meanings'));
  const inputs: CardInputsDraft = {
    word,
    wordPointed,
    meanings: meanings.length === 0 ? [blankMeaning()] : meanings,
    partOfSpeech: chips.partOfSpeech.value,
    root: text('root'),
    noun: nounDraftFrom({ gender: chips.gender.value, forms, tov: ending }),
    verb: verbDraftFrom({
      binyan: chips.binyan.value,
      forms,
      // Only a verb's answers hold a past, where a noun's hold its `טוב`.
      ...(chips.partOfSpeech.value === 'verb'
        ? { pastPointed: afterWord(wordPointed, text('answerPointed')), pastUnpointed: ending }
        : { pastPointed: undefined, pastUnpointed: undefined }),
    }),
    adjective: adjectiveInputsFrom(forms),
  };

  return {
    inputs,
    edits: Object.fromEntries(
      TEXTAREA_FIELDS.map((key) => [key, ankiFieldHtmlToTextarea(html(key))]),
    ),
    trickyForms: [trickyForm(TRICKY_FORM_FIELDS[0]), trickyForm(TRICKY_FORM_FIELDS[1])],
    examples: examplesFromHtml(html('examples')),
    media: {
      images: imagesIn('images'),
      audio: recordingsFrom(soundsInAnkiField(html('audio')), {
        word,
        verbPast: holdsVerbPast(inputs) ? inputs.verb.pastUnpointed : undefined,
      }),
    },
    unoffered: Object.fromEntries(
      Object.entries(chips).flatMap(([input, { unoffered }]) =>
        unoffered === undefined ? [] : [[input, unoffered]],
      ),
    ),
  };
}
