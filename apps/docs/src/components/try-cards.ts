// The words on the home page, and what the page says about each one a visitor tries. The cards, and
// what the card helper filled in, are generated: `pnpm showcase` writes `try-cards.json`, from the
// words `apps/editor/e2e/showcase-cards.ts` lists. To add a word, add it there, run that, and then
// describe it here.
import showcase from '../assets/showcase/try-cards.json';

export const CARD_STYLING = showcase.styling;

export type WordId = keyof typeof showcase.words;

type Answer = {
  // What its button says.
  text: string;
  // Said under the card once it's picked.
  reply: string;
};

type Word = {
  id: WordId;
  hebrew: string;
  // Each by the label of the field it is read from.
  filledIn: { label: string; field: string }[];
  // What this card asks. Each word shows one card, so the line can say what there is to notice.
  // *Rejected: a button for each direction, because picking a word then changed the direction too. Rejected: a Listening
  // card, because a visitor whose device has no Hebrew voice couldn't hear it.*
  asks: string;
  question: string;
  // With no wrong answer to pick, the one button is “Show answer”.
  right: Answer;
  wrong?: Answer;
};

// Each shows something the others don't: a noun's gender, a verb's forms, and a word that is hard to
// read without niqqud.
export const WORDS: readonly Word[] = [
  {
    id: 'chatul',
    hebrew: 'חתול',
    filledIn: [
      { label: 'With niqqud', field: 'Hebrew word, with niqqud' },
      { label: 'Gender', field: 'Gender' },
      { label: 'Plural', field: 'Masculine plural, with niqqud' },
      { label: 'Female cat', field: 'Feminine singular, with niqqud' },
      { label: 'Root', field: 'Root, like דבר or ד.ב.ר' },
    ],
    asks: 'This card asks for the Hebrew. You need to know the word’s gender to answer.',
    question: 'How do you say “a good cat”?',
    right: {
      text: 'חתול טוב',
      reply: 'Yes. חתול is masculine, and Anki shows masculine words in blue.',
    },
    wrong: {
      text: 'חתול טובה',
      reply: 'Not quite. חתול is masculine, so “a good cat” is חתול טוב.',
    },
  },
  {
    id: 'lashevet',
    hebrew: 'לשבת',
    filledIn: [
      { label: 'To sit', field: 'Infinitive, with niqqud' },
      { label: 'He sat', field: 'Past for “he”, with niqqud' },
      { label: 'He sits', field: 'Present for “he”, with niqqud' },
      { label: 'He will sit', field: 'Future for “he”, with niqqud' },
      { label: 'Binyan', field: 'Binyan' },
      { label: 'Root', field: 'Root, like דבר or ד.ב.ר' },
    ],
    asks: 'This card asks for two forms: the infinitive and the past tense.',
    question: 'How do you say “to sit”, and then “he sat”?',
    right: {
      text: 'Show answer',
      reply: 'לשבת is “to sit”, and ישב is “he sat”. You learn both forms together.',
    },
  },
  {
    id: 'sefer',
    hebrew: 'ספר',
    filledIn: [
      { label: 'With niqqud', field: 'Hebrew word, with niqqud' },
      { label: 'Gender', field: 'Gender' },
      { label: 'Plural', field: 'Masculine plural, with niqqud' },
    ],
    asks: 'This card asks for the English. ספר has several meanings, so a phrase shows which meaning to give.',
    question: 'What does ספר mean in this phrase?',
    right: { text: 'book', reply: 'Yes. קראתי ספר means “I read a book”.' },
    wrong: { text: 'barber', reply: 'Not here. קראתי ספר means “I read a book”.' },
  },
];

/** One view of the phone: a side of a card, and what the visitor can press under it. */
export type Face = {
  id: string;
  wordId: WordId;
  card: string;
  // Under the card: a question on a front, and a reply on a back.
  text: string;
  buttons: Button[];
};

type Button = {
  label: string;
  // The face it shows.
  shows: string;
  kind: 'main' | 'quiet';
};

export function firstFaceId({ id }: Word): string {
  return faceId(id, 'front');
}

/** The answer side of a word's card, after the right answer. */
export function backOf(id: WordId): string {
  return showcase.words[id].back;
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

export function facesOf(words: readonly Word[]): Face[] {
  return words.flatMap((word, index) => cardFaces(word, words[(index + 1) % words.length]));
}

function cardFaces(word: Word, next: Word): Face[] {
  const cards: { front: string; back: string; wrongBack?: string } = showcase.words[word.id];
  const answers = [
    { side: 'right' as const, answer: word.right, card: cards.back },
    // A card that isn't typed has one back, whatever the visitor picked.
    ...(word.wrong
      ? [{ side: 'wrong' as const, answer: word.wrong, card: cards.wrongBack ?? cards.back }]
      : []),
  ]
    // By their text, so the right one isn't always first.
    .toSorted((a, b) => (a.answer.text < b.answer.text ? -1 : 1));
  return [
    {
      id: firstFaceId(word),
      wordId: word.id,
      card: cards.front,
      text: word.question,
      buttons: answers.map(({ side, answer }) => ({
        label: answer.text,
        shows: faceId(word.id, side),
        kind: 'main',
      })),
    },
    ...answers.map(({ side, answer, card }) => ({
      id: faceId(word.id, side),
      wordId: word.id,
      card,
      text: answer.reply,
      buttons: [
        { label: 'Again', shows: firstFaceId(word), kind: 'quiet' as const },
        { label: `Next: ${next.hebrew}`, shows: firstFaceId(next), kind: 'main' as const },
      ],
    })),
  ];
}

function faceId(wordId: WordId, side: 'front' | 'right' | 'wrong'): string {
  return `${wordId}-${side}`;
}
