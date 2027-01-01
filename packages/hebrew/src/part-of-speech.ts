// As the deck's `Part of speech` field spells them.
export const PARTS_OF_SPEECH = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'preposition',
  'phrase',
  'other',
] as const;

export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];

// The ones with no inputs of their own, beyond the word and its meanings.
export type PlainPartOfSpeech = Extract<
  PartOfSpeech,
  'adverb' | 'preposition' | 'phrase' | 'other'
>;
