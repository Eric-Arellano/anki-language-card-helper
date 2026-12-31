import { rewordFirstSense } from '@anki-hebrew/dictionary/senses.ts';
import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/normalize.ts';
import { type IrregularPlural, irregularPlural } from '@anki-hebrew/hebrew/plural.ts';
import { englishPlural } from '../english-plural.ts';
import { filledMeanings } from '../meanings/filled.ts';
import type { MeaningLine } from '../meanings/line.ts';
import type { NounDraft } from '../parts-of-speech/noun.ts';
import { pluralWithTov } from '../parts-of-speech/tov.ts';

type PluralHint = {
  plural: string;
  reason: IrregularPlural;
  // What a variant card for it could ask for, pointed: `שֻׁלְחָנוֹת טוֹבִים` or `בָּתִּים`.
  answer: string;
  // The English a variant card for it could show, `good tables` or `houses`, or blank when unknown.
  prompt: string;
};

/** The plurals in `noun` irregular enough to suggest a variant card for, the human to decide. */
export function pluralHints(
  noun: NounDraft,
  pointed: string,
  meanings: readonly MeaningLine[],
): PluralHint[] {
  if (noun.gender === undefined || noun.pluralOnly) return [];
  // The first meaning is the one the card leads with.
  const [meaning] = filledMeanings(meanings);
  const pairs: { singular: string; plural: string; gender: Gender; english: string }[] = [
    {
      singular: pointed,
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
            english: '',
          },
        ]
      : []),
  ];
  const hints = pairs.flatMap((pair) => {
    const reason = irregularPlural(pair);
    if (reason === undefined) return [];
    const plural = pair.plural.trim();
    return [{ plural, reason, ...cardFor({ ...pair, plural, reason }) }];
  });
  // The same plural typed under both genders is one hint.
  return hints.filter(
    (hint, index) =>
      hints.findIndex((other) => isSamePointedText(other.plural, hint.plural)) === index,
  );
}

// טוב shows the gender that a misleading ending hides. Where the letters change instead, it would
// teach nothing.
function cardFor({
  plural,
  reason,
  gender,
  english,
}: {
  plural: string;
  reason: IrregularPlural;
  gender: Gender;
  english: string;
}): Pick<PluralHint, 'answer' | 'prompt'> {
  if (reason === 'changed-stem') {
    return { answer: plural, prompt: rewordFirstSense(english, englishPlural) };
  }
  return {
    answer: pluralWithTov(plural, gender),
    prompt: rewordFirstSense(english, (sense) => `good ${englishPlural(sense)}`),
  };
}
