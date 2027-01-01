// Which of the note type's cards a note makes. Anki makes a card when its front shows at least one
// filled field, which is how a tricky form's card waits for its answer. Each rule below names the
// fields its front in `note-type/` shows, so editing a front in Anki means editing its rule here.
import type { FieldKey, FieldValues } from './note-type.ts';

// In Anki's order, under Anki's names.
export const CARD_TYPES = [
  'Reading',
  'Writing',
  'Listening',
  'Tricky form 1',
  'Tricky form 2',
] as const;

export type CardType = (typeof CARD_TYPES)[number];

/** The card types that Settings can turn off. */
export const SETTINGS_CARD_TYPES = ['Writing', 'Listening'] as const satisfies readonly CardType[];

export type SettingsCardType = (typeof SETTINGS_CARD_TYPES)[number];

/** The card of each tricky form, in the order of `TRICKY_FORM_FIELDS`. */
export const TRICKY_FORM_CARD_TYPES = [
  'Tricky form 1',
  'Tricky form 2',
] as const satisfies readonly CardType[];

/** A card type that one word can go without. */
export type OptionalCardType = SettingsCardType | (typeof TRICKY_FORM_CARD_TYPES)[number];

// Anki counts a field holding only whitespace, `<br>` or `<div>` tags as blank.
const BLANK = /^(?:\s|<\/?(?:br|div) ?\/?>)*$/i;

function isFilled(fields: FieldValues, key: FieldKey): boolean {
  return !BLANK.test(fields[key] ?? '');
}

const SHOWS_A_FIELD: Record<CardType, (filled: (key: FieldKey) => boolean) => boolean> = {
  Reading: (filled) => filled('word') || filled('readingHint'),
  // `Part of speech` and `Binyan` count, though the front shows them only as attributes.
  Writing: (filled) =>
    (['meanings', 'images', 'partOfSpeech', 'binyan', 'answer'] as const).some(filled),
  // The computer voice reads one of the last two when there's no recording. Anki counts the
  // `Word pointed` inside `{{^Binyan}}` even while `Binyan` is filled.
  Listening: (filled) =>
    filled('audio') || filled('wordPointed') || (filled('binyan') && filled('answerPointed')),
  // The prompt sits inside a section on the answer, so a card needs both. `Meanings` sits inside one
  // on the prompt too, so it makes no card by itself.
  'Tricky form 1': (filled) => filled('trickyForm1Answer') && filled('trickyForm1Prompt'),
  'Tricky form 2': (filled) => filled('trickyForm2Answer') && filled('trickyForm2Prompt'),
};

/** The cards Anki makes for a note holding `fields`, in Anki's order. */
export function cardsMadeBy(fields: FieldValues): CardType[] {
  return CARD_TYPES.filter((cardType) => SHOWS_A_FIELD[cardType]((key) => isFilled(fields, key)));
}

/**
 * The cards Anki adds when a note holding `before` is saved with `after`, where a new note holds
 * nothing before. Anki never removes a card when a field empties, so a save only ever adds.
 */
export function cardsAddedBy(before: FieldValues, after: FieldValues): CardType[] {
  const held = cardsMadeBy(before);
  return cardsMadeBy(after).filter((card) => !held.includes(card));
}
