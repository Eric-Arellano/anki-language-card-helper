import { describe, expect, test } from 'vitest';
import { facesOf, filledInFor, firstFaceId, WORDS } from './try-cards.ts';

describe('facesOf', () => {
  const faces = facesOf(WORDS);

  test('gives each face an ID of its own', () => {
    expect(new Set(faces.map((face) => face.id)).size).toBe(faces.length);
  });

  test('has every button lead to a face', () => {
    const ids = faces.map((face) => face.id);
    const targets = [
      ...WORDS.map(firstFaceId),
      ...faces.flatMap((face) => face.buttons.map((button) => button.shows)),
    ];
    expect(targets.filter((target) => !ids.includes(target))).toEqual([]);
  });

  test('offers each answer, and only “Show answer” where there is one', () => {
    const labels = Object.fromEntries(
      faces
        .filter((face) => face.id.endsWith('-front'))
        .map((face) => [face.id, face.buttons.map((button) => button.label)]),
    );
    expect(labels).toEqual({
      'shulchan-front': ['שולחן טוב', 'שולחן טובה'],
      'lashevet-front': ['Show answer'],
      'sefer-front': ['book', 'he counted'],
    });
  });

  // The words here and the answers `showcase-try-cards.ts` typed are written apart, so check they
  // agree.
  test('shows the card Anki marked for the answer its button names', () => {
    const typed = faces
      .map((face) => ({ id: face.id, typed: typedAnswer(face.card) }))
      .filter((face) => face.typed !== undefined);
    expect(typed).toEqual([
      { id: 'shulchan-right', typed: 'שולחן טוב' },
      { id: 'shulchan-wrong', typed: 'שולחן טובה' },
      { id: 'lashevet-right', typed: 'לשבת ישב' },
    ]);
  });

  test('has each answer say the word, and a verb its past too', () => {
    const said = faces.flatMap(({ id, card }) =>
      Array.from(card.matchAll(/data-says="(.*?)"/g), ([, says]) => [id, says]),
    );
    expect(said).toEqual([
      ['shulchan-right', 'שֻׁלְחָן'],
      ['shulchan-wrong', 'שֻׁלְחָן'],
      ['lashevet-right', 'לָשֶׁבֶת יָשַׁב'],
      ['sefer-right', 'סֵפֶר'],
      ['sefer-wrong', 'סֵפֶר'],
    ]);
  });
});

describe('filledInFor', () => {
  test('finds every field the page names', () => {
    expect(WORDS.map((word) => filledInFor(word).length)).toEqual([4, 6, 3]);
  });
});

// The first line of Anki's comparison.
function typedAnswer(card: string): string | undefined {
  return /<code id="typeans">(.*?)(?:<br>|<\/code>)/s.exec(card)?.[1].replace(/<[^>]+>/g, '');
}
