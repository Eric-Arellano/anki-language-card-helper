// The words on the home page, and what the page says about each one. The cards, and what the card
// helper filled in, are generated: `pnpm showcase` writes `try-cards.json`, from the words
// `apps/editor/e2e/showcase-try-cards.ts` lists. To add a word, add it there, run that, and then
// describe it here.
import showcase from '../assets/showcase/try-cards.json';

export const CARD_STYLING = showcase.styling;

export type WordId = keyof typeof showcase.words;

type Word = {
  id: WordId;
  typed: string;
  // What is hard about the word. A statement, because a question beside a word reads as one the card
  // helper asks.
  problem: string;
  // Each by the label of the field it is read from.
  filledIn: { label: string; field: string }[];
  // Said over each side of the card. Each word shows one card, so the lines can say what there is to
  // notice.
  // *Rejected: a Listening card, because a visitor whose device has no Hebrew voice couldn't hear it.*
  front: string;
  back: string;
};

// Each shows one thing that is hard about Hebrew, and how a card deals with it. Together they are the
// home page's pitch, so nothing below the cards explains it again.
export const WORDS: readonly Word[] = [
  {
    id: 'ir',
    typed: 'עיר',
    problem: 'A gender you can’t see',
    filledIn: [
      { label: 'With niqqud', field: 'Hebrew word, with niqqud' },
      { label: 'Gender', field: 'Gender' },
      { label: 'Plural', field: 'Plural, with niqqud' },
    ],
    front: 'The card asks for the noun with “good”, so you need to know the noun’s gender.',
    back: 'You type עיר טובה, and Anki checks it. Feminine nouns are pink.',
  },
  {
    id: 'lashevet',
    typed: 'ישב',
    problem: 'An infinitive you can’t guess',
    filledIn: [
      { label: 'To sit', field: 'Infinitive, with niqqud' },
      { label: 'He sat', field: 'Past for “he”, with niqqud' },
      { label: 'He will sit', field: 'Future for “he”, with niqqud' },
      { label: 'Root', field: 'Root, like דבר or ד.ב.ר' },
    ],
    front: 'The card asks for the infinitive and the past tense, so you learn them together.',
    back: 'You type לשבת ישב, and Anki checks both forms.',
  },
  {
    id: 'sefer',
    typed: 'ספר',
    problem: 'One spelling, several words',
    filledIn: [
      { label: 'With niqqud', field: 'Hebrew word, with niqqud' },
      { label: 'Gender', field: 'Gender' },
      { label: 'Plural', field: 'Masculine plural, with niqqud' },
      { label: 'Hint', field: 'Reading hint' },
    ],
    front: 'The card gives a hint, because ספר can also be “barber” or “he counted”.',
    back: 'You recall the English, and then check whether you were right.',
  },
  {
    id: 'rechev',
    typed: 'car',
    problem: 'One meaning, several words',
    filledIn: [
      { label: 'In Hebrew', field: 'Hebrew word, with niqqud' },
      { label: 'Gender', field: 'Gender' },
      { label: 'Plural', field: 'Masculine plural, with niqqud' },
    ],
    front: 'Say your deck already has two words for “car”. The card rules them out.',
    back: 'You type רכב טוב, and Anki checks it.',
  },
];

/** The two sides of a word's card. The back is after the right answer. */
export function sidesOf(id: WordId): { front: string; back: string } {
  const { front, back } = showcase.words[id];
  return { front, back };
}

/** What the card helper filled in for a word, as the page labels it. */
export function filledInFor({ id, filledIn }: Word): { label: string; value: string }[] {
  const fields: Record<string, string | undefined> = showcase.words[id].filledIn;
  return filledIn.map(({ label, field }) => {
    const value = fields[field];
    if (value === undefined) throw new Error(`The card helper filled in no “${field}” for ${id}`);
    return { label, value };
  });
}
