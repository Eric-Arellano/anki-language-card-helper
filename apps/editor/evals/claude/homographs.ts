import type { Homograph } from '@anki-hebrew/card/reading-hint/homographs.ts';

/** What the dictionary lists as the other readings of ספר. */
export const SEFER_HOMOGRAPHS: Homograph[] = [
  { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
  { pointed: 'סָפַר', form: 'past for he', partOfSpeech: 'verb', definitions: ['to count'] },
  { pointed: 'סְפָר', partOfSpeech: 'noun', definitions: ['border, frontier'] },
];

/** What the dictionary lists as the other readings of דלק. */
export const DELEK_HOMOGRAPHS: Homograph[] = [
  {
    pointed: 'דָּלַק',
    form: 'past for he',
    partOfSpeech: 'verb',
    definitions: ['to burn', 'to chase'],
  },
  { pointed: 'דָּלָק', partOfSpeech: 'noun', definitions: ['marten'] },
];
