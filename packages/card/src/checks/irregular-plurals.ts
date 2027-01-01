import { rewordFirstSense } from '@anki-hebrew/dictionary/senses.ts';
import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import { type IrregularPlural, irregularPlural } from '@anki-hebrew/hebrew/plural.ts';
import { englishPlural } from '../english-plural.ts';
import { filledMeanings } from '../meanings/filled.ts';
import type { MeaningLine } from '../meanings/line.ts';
import type { NounDraft } from '../parts-of-speech/noun.ts';
import { pluralWithTov } from '../parts-of-speech/tov.ts';
import type { TrickyFormOffer, TrickyFormText } from '../tricky-forms.ts';

/** The plurals in `noun` irregular enough to offer a card for, the word's own before its feminine's. */
export function irregularPlurals(
  noun: NounDraft,
  wordPointed: string,
  meanings: readonly MeaningLine[],
  // What the feminine's own entry says it means, or blank.
  feminineEnglish: string,
): TrickyFormOffer[] {
  if (noun.gender === undefined || noun.pluralOnly) return [];
  // The first meaning is the one the card leads with.
  const [meaning] = filledMeanings(meanings);
  const pairs: { singular: string; plural: string; gender: Gender; english: string }[] = [
    {
      singular: wordPointed,
      plural: noun.plural,
      gender: noun.gender,
      english: meaning?.english ?? '',
    },
    // A feminine counterpart is a noun in its own right: `אֵם` → `אִמָּהוֹת`. Its English is
    // nowhere in the note, and “female dogs” would be wrong for מלכה.
    ...(noun.gender === 'm'
      ? [
          {
            singular: noun.feminine,
            plural: noun.femininePlural,
            gender: 'f' as const,
            english: feminineEnglish,
          },
        ]
      : []),
  ];
  return pairs.flatMap((pair) => {
    const kind = irregularPlural(pair);
    if (kind === undefined) return [];
    const form = pair.plural.trim();
    const reason = { kind, singular: pair.singular.trim() };
    return [{ form, reason, ...cardFor({ ...pair, plural: form, kind }) }];
  });
}

// טוב shows the gender that a misleading ending hides. Where the letters change instead, it would
// teach nothing.
function cardFor({
  plural,
  kind,
  gender,
  english,
}: {
  plural: string;
  kind: IrregularPlural;
  gender: Gender;
  english: string;
}): TrickyFormText {
  if (kind === 'changed-stem') {
    return { answer: plural, prompt: rewordFirstSense(english, englishPlural) };
  }
  return {
    answer: pluralWithTov(plural, gender),
    prompt: rewordFirstSense(english, (sense) => `good ${englishPlural(sense)}`),
  };
}
