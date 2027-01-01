import type { MeaningSuggestions } from '@anki-hebrew/card/ai/requests.ts';
import type { Graded } from '../graded.ts';
import type { MeaningsCase } from './cases.ts';

// More than any card needs, though a meaning may carry a label and a few words in parentheses.
const MAX_WORDS = 10;
// A longer search finds less, and is a long link.
const MAX_PHRASE_WORDS = 6;

function isSameSet(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((index) => b.includes(index));
}

export function gradeMeanings(
  { name, request, expected, reworded, combined, uncommon, first }: MeaningsCase,
  { meanings }: MeaningSuggestions,
): Graded {
  const expectationProblems = expected.flatMap((want) => {
    const matching = meanings.filter(({ english }) => english.includes(want.meaning));
    if (matching.length === 0) return [`MISSING ${name}: no meaning with “${want.meaning}”`];
    return matching.flatMap(({ english, preposition, imageSearch }) => [
      ...(want.takes === undefined || (preposition && want.takes.includes(preposition))
        ? []
        : [`WRONG ${name}: “${english}” takes ${preposition}`]),
      ...(want.wording === undefined || want.wording.test(english)
        ? []
        : [`WORDING ${name}: “${english}”`]),
      ...(want.pictures === undefined ||
      imageSearch === undefined ||
      imageSearch.replacesEnglish === (want.pictures === 'byPhrase')
        ? []
        : [`WRONG SEARCH ${name}: “${english}” or “${imageSearch.phrase}”`]),
    ]);
  });

  const definitionProblems = request.dictionaryDefinitions.flatMap((definition, index) => {
    if (definition.isCovered) return [];
    const drawn = meanings.filter((each) => each.fromDefinitionIndices.includes(index));
    if (drawn.length === 0) return [`SKIPPED ${name}: “${definition.english}”`];
    const chosen = definition.preposition;
    return chosen === undefined || drawn.some(({ preposition }) => preposition === chosen)
      ? []
      : [`OVERRODE ${name}: ${chosen} for “${definition.english}”`];
  });

  // One whose definitions each have a meaning of their own too only adds a preposition they share.
  const alone = meanings.flatMap(({ fromDefinitionIndices: [only, ...others] }) =>
    only === undefined || others.length > 0 ? [] : [only],
  );
  const combinations = meanings.filter(
    ({ fromDefinitionIndices }) =>
      fromDefinitionIndices.length > 1 &&
      !fromDefinitionIndices.every((index) => alone.includes(index)),
  );
  const combinationProblems = [
    ...combined
      .filter((group) => !combinations.some((c) => isSameSet(c.fromDefinitionIndices, group)))
      .map((group) => `APART ${name}: definitions ${group.map((index) => index + 1).join(', ')}`),
    ...combinations.flatMap(({ english, fromDefinitionIndices, separately = [] }) => [
      ...(combined.some((group) => isSameSet(group, fromDefinitionIndices))
        ? []
        : [`COMBINED ${name}: “${english}”`]),
      ...(separately.length === fromDefinitionIndices.length
        ? []
        : [`NOT SEPARATELY ${name}: “${english}”`]),
    ]),
  ];

  const uncommonAt = meanings.flatMap(({ fromDefinitionIndices }, at) =>
    fromDefinitionIndices.some((index) => uncommon.includes(index)) ? [at] : [],
  );
  const uncommonProblems = uncommonAt.flatMap((at) => {
    const { english } = meanings[at] ?? { english: '' };
    const isLast = meanings.slice(at).every((_, later) => uncommonAt.includes(at + later));
    return [
      ...(english.startsWith('(') ? [] : [`UNLABELED ${name}: “${english}”`]),
      ...(isLast ? [] : [`TOO EARLY ${name}: “${english}”`]),
    ];
  });

  const rowProblems = request.meanings.flatMap(({ english }, index) =>
    meanings.some((each) => each.fromRowIndex === index && each.english === english)
      ? []
      : [`REWORDED ${name}: “${english}”`],
  );

  const rewordedRows = meanings.flatMap(({ fromRowIndex, rewording }) =>
    fromRowIndex === undefined || rewording === undefined ? [] : [fromRowIndex],
  );
  const rewordingProblems = request.meanings.flatMap(({ english }, index) => {
    if (reworded.includes(index) === rewordedRows.includes(index)) return [];
    return [`${reworded.includes(index) ? 'LEFT POOR' : 'NITPICKED'} ${name}: “${english}”`];
  });

  const firstProblems =
    first === undefined || meanings[0]?.fromDefinitionIndices.includes(first)
      ? []
      : [`NOT FIRST ${name}: definition ${first + 1}`];

  const improved = meanings.filter(({ fromRowIndex }) => fromRowIndex === undefined);
  const longProblems = improved.flatMap(({ english }) =>
    english.split(/\s+/).length > MAX_WORDS ? [`LONG ${name}: “${english}”`] : [],
  );
  // Only another preposition can give a word a meaning that Wiktionary lacks.
  const addedProblems = improved.flatMap(({ english, fromDefinitionIndices }) =>
    request.partOfSpeech !== 'verb' && fromDefinitionIndices.length === 0
      ? [`ADDED ${name}: “${english}”`]
      : [],
  );

  const phraseProblems = meanings.flatMap(({ english, imageSearch }) => {
    if (imageSearch === undefined) return [`NO SEARCH ${name}: “${english}”`];
    const { phrase } = imageSearch;
    return phrase.split(/\s+/).length > MAX_PHRASE_WORDS
      ? [`LONG SEARCH ${name}: “${phrase}”`]
      : [];
  });

  const lines = [
    `${name}:`,
    ...meanings.flatMap(
      ({
        english,
        preposition,
        fromRowIndex,
        fromDefinitionIndices,
        separately = [],
        rewording,
        imageSearch,
        note,
      }) => [
        `  ${english}${preposition === undefined ? '' : ` [${preposition}]`} from ${[
          ...(fromRowIndex === undefined ? [] : [`line ${fromRowIndex + 1}`]),
          ...fromDefinitionIndices.map((index) => `definition ${index + 1}`),
        ].join(
          ', ',
        )}${rewording === undefined ? '' : ` | better: ${rewording}`}${note === undefined ? '' : ` | ${note}`}`,
        ...(imageSearch === undefined
          ? []
          : [
              `    pictures of “${imageSearch.phrase}”${imageSearch.replacesEnglish ? '' : ', not needed'}`,
            ]),
        ...separately.map((one) => `    ${one.definitionIndex + 1}: ${one.english}`),
      ],
    ),
  ];
  return {
    problems: [
      ...expectationProblems,
      ...definitionProblems,
      ...combinationProblems,
      ...uncommonProblems,
      ...firstProblems,
      ...longProblems,
      ...addedProblems,
      ...rowProblems,
      ...rewordingProblems,
      ...phraseProblems,
    ],
    lines,
  };
}
