import type { Gender } from '@anki-hebrew/hebrew/gender.ts';

// The deck's convention gives an `mf` noun the masculine. A noun that is only plural agrees in the
// plural: “מים טובים”.
export function answerTov({
  gender,
  pluralOnly,
}: {
  gender: Gender;
  pluralOnly: boolean;
}): 'טוב' | 'טובה' | 'טובים' | 'טובות' {
  if (pluralOnly) return gender === 'f' ? 'טובות' : 'טובים';
  return gender === 'f' ? 'טובה' : 'טוב';
}

const POINTED_TOV = { טוב: 'טוֹב', טובה: 'טוֹבָה', טובים: 'טוֹבִים', טובות: 'טוֹבוֹת' } as const;

/** `answerTov` with niqqud. */
export function pointedAnswerTov(noun: { gender: Gender; pluralOnly: boolean }) {
  return POINTED_TOV[answerTov(noun)];
}

/** Whether `tov` is what `answerTov` gives a noun that is only plural. */
export function isPluralTov(tov: string): boolean {
  return tov === 'טובים' || tov === 'טובות';
}

/**
 * The pointed `plural` with a טוב that agrees with the noun's grammatical gender, not with the
 * plural's suffix: “אָבוֹת טוֹבִים”, “שָׁנִים טוֹבוֹת”.
 */
export function pluralWithTov(plural: string, gender: Gender): string {
  return `${plural} ${pointedAnswerTov({ gender, pluralOnly: true })}`;
}
