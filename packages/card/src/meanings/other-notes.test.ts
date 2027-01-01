import { toComparisonKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { describe, expect, test } from 'vitest';
import { meaningsToAnkiFieldHtml } from './html.ts';
import { changesToOtherNotes, type DeckNote, type SavedWord } from './other-notes.ts';

/** A note as the card helper writes it, with one meaning that names `named`. */
function deckNote(noteId: number, word: string, english: string, named: string[] = []): DeckNote {
  return {
    noteId,
    mod: 1,
    word,
    spelling: toComparisonKey(word),
    meanings: [english],
    meaningsHtml: car(english, named),
  };
}

function car(english: string, named: string[]): string {
  return meaningsToAnkiFieldHtml([{ english }], new Map([[english, named]]));
}

/** רכב as it is saved, new unless `held` says what Anki holds of it. */
function rechev(meanings: string[], held?: DeckNote): SavedWord {
  return {
    noteId: held?.noteId,
    word: 'רֶכֶב',
    spellings: [toComparisonKey('רכב')],
    meanings,
    meaningsBefore: held?.meanings ?? [],
  };
}

const mechonit = deckNote(1, 'מְכוֹנִית', 'car');
const oto = deckNote(2, 'אוֹטוֹ', '(colloquial) car');

describe('changesToOtherNotes', () => {
  test('has each word that shares the English name the new one, and each other', () => {
    expect(changesToOtherNotes(rechev(['car']), [mechonit, oto])).toEqual([
      {
        noteId: 1,
        mod: 1,
        word: 'מְכוֹנִית',
        effect: { kind: 'startsNaming', word: 'רֶכֶב' },
        newMeaningsHtml: car('car', ['אוֹטוֹ', 'רֶכֶב']),
      },
      {
        noteId: 2,
        mod: 1,
        word: 'אוֹטוֹ',
        effect: { kind: 'startsNaming', word: 'רֶכֶב' },
        newMeaningsHtml: car('(colloquial) car', ['מְכוֹנִית', 'רֶכֶב']),
      },
    ]);
  });

  test('leaves out a word whose brackets tell it apart', () => {
    const bus = deckNote(1, 'אוֹטוֹבּוּס', 'car (for many people)');
    expect(changesToOtherNotes(rechev(['car']), [bus])).toEqual([]);
  });

  test('leaves out another note for the same word', () => {
    expect(changesToOtherNotes(rechev(['car']), [deckNote(1, 'רֶכֶב', 'car')])).toEqual([]);
  });

  test('changes only the meaning they share, and keeps what the others name', () => {
    const lalechet: DeckNote = {
      ...deckNote(1, 'לָלֶכֶת', 'to go'),
      meanings: ['to go', 'to leave', 'to walk'],
      meaningsHtml: meaningsToAnkiFieldHtml(
        [{ english: 'to go', preposition: 'ל' }, { english: 'to leave' }, { english: 'to walk' }],
        new Map([['to leave', ['לַעֲזֹב']]]),
      ),
    };
    // It means “to walk” too, but the word saved doesn't.
    const letayel = deckNote(2, 'לְטַיֵּל', 'to walk');
    const linsoa: SavedWord = { ...rechev(['to go']), word: 'לִנְסֹעַ', spellings: ['לנסוע'] };
    const [change] = changesToOtherNotes(linsoa, [lalechet, letayel]);
    expect(change?.newMeaningsHtml).toBe(
      meaningsToAnkiFieldHtml(
        [{ english: 'to go', preposition: 'ל' }, { english: 'to leave' }, { english: 'to walk' }],
        new Map([
          ['to go', ['לִנְסֹעַ']],
          ['to leave', ['לַעֲזֹב']],
        ]),
      ),
    );
  });

  test('gives no new field for one that someone edited in Anki', () => {
    const edited = { ...mechonit, meaningsHtml: '<b>car</b>' };
    expect(changesToOtherNotes(rechev(['car']), [edited])).toMatchObject([
      { word: 'מְכוֹנִית', newMeaningsHtml: undefined },
    ]);
  });

  describe('for a word that Anki holds', () => {
    const held = deckNote(3, 'רֶכֶב', 'car', ['מְכוֹנִית']);
    const namesRechev = deckNote(1, 'מְכוֹנִית', 'car', ['רֶכֶב']);

    test('changes nothing that already names the right words, in any order', () => {
      expect(changesToOtherNotes(rechev(['car']), [mechonit])).toHaveLength(1);
      expect(changesToOtherNotes(rechev(['car'], held), [namesRechev, held])).toEqual([]);
      const namesBoth = deckNote(1, 'מְכוֹנִית', 'car', ['רֶכֶב', 'אוֹטוֹ']);
      const otoNamesBoth = deckNote(2, 'אוֹטוֹ', 'car', ['רֶכֶב', 'מְכוֹנִית']);
      expect(changesToOtherNotes(rechev(['car'], held), [namesBoth, otoNamesBoth, held])).toEqual(
        [],
      );
    });

    test('takes its name away once it no longer means the same', () => {
      expect(changesToOtherNotes(rechev(['vehicle'], held), [namesRechev, held])).toMatchObject([
        { effect: { kind: 'stopsNaming', word: 'רֶכֶב' }, newMeaningsHtml: 'car' },
      ]);
    });

    test('replaces its old spelling', () => {
      const unpointed = deckNote(3, 'רכב', 'car', ['מְכוֹנִית']);
      const namesUnpointed = deckNote(1, 'מְכוֹנִית', 'car', ['רכב']);
      expect(
        changesToOtherNotes(rechev(['car'], unpointed), [namesUnpointed, unpointed]),
      ).toMatchObject([
        { effect: { kind: 'startsNaming', word: 'רֶכֶב' }, newMeaningsHtml: car('car', ['רֶכֶב']) },
      ]);
    });

    test('has a word that names it catch up with the rest of the deck', () => {
      expect(changesToOtherNotes(rechev(['car'], held), [namesRechev, oto, held])).toMatchObject([
        {
          word: 'מְכוֹנִית',
          effect: { kind: 'updatesOtherNames' },
          newMeaningsHtml: car('car', ['אוֹטוֹ', 'רֶכֶב']),
        },
        { word: 'אוֹטוֹ', effect: { kind: 'startsNaming', word: 'רֶכֶב' } },
      ]);
    });
  });
});
