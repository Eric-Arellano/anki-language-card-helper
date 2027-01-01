// Claude's three steps in the order a learner clicks them, each on what the last one gave: the meanings,
// then the examples, then the check.

import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { examplesRequest } from '@anki-hebrew/card/ai/examples-request.ts';
import { withMeaningsImproved } from '@anki-hebrew/card/ai/improved-meanings.ts';
import { meaningsRequest } from '@anki-hebrew/card/ai/meanings-request.ts';
import { type CardDraft, emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { type PrefillChoices, prefillDraft } from '@anki-hebrew/card/entry/prefill.ts';
import { missingInputs } from '@anki-hebrew/card/inputs.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings/filled.ts';
import { noteToSave } from '@anki-hebrew/card/note/to-note.ts';
import { homographsOf } from '@anki-hebrew/card/reading-hint/homographs.ts';
import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import type { QueryEntries } from '@anki-hebrew/dictionary/entries.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { checkNote } from '#lib/ai/check.ts';
import { writeExamples } from '#lib/ai/examples.ts';
import { suggestMeanings } from '#lib/ai/meanings.ts';
import type { CheckRequest } from '#lib/ai/note-text.ts';
import { exampleLines, exampleProblems } from '../examples/grade.ts';
import type { EvalCase, Graded } from '../graded.ts';
import type { FillWord } from './words.ts';

/** A word as a learner has it once they picked its entry, with what the check is told of its spelling. */
type Started = {
  name: string;
  entry: DictionaryCandidate;
  partOfSpeech: CheckRequest['partOfSpeech'];
  draft: CardDraft;
  lookup: Awaited<ReturnType<typeof lookUp>>;
};

export async function fillCases(words: readonly FillWord[]): Promise<EvalCase[]> {
  const index = await buildFixtureIndex();
  try {
    const started = await Promise.all(words.map((word) => startWord(word, localIndex(index))));
    return started.map((word) => ({ name: word.name, grade: (claude) => fillWord(word, claude) }));
  } finally {
    index.remove();
  }
}

async function startWord(
  { title, pointed, partOfSpeech, typed = title }: FillWord,
  queryEntries: QueryEntries,
): Promise<Started> {
  const { candidates } = await lookUp(title, queryEntries);
  const entry = candidates.find(
    (each) =>
      each.title === title && each.pointed === pointed && each.partOfSpeech === partOfSpeech,
  );
  if (entry === undefined)
    throw new Error(`The fixture has no ${partOfSpeech} ${pointed ?? title}`);
  const empty = emptyCardDraft();
  const { draft, choices } = prefillDraft({ ...empty.inputs, word: typed }, entry);
  const inputs = withFirstChoices(draft, choices);
  const missing = missingInputs(inputs);
  if (missing.length > 0) throw new Error(`${title} is missing its ${missing.join(', ')}`);
  return {
    name: `${inputs.word} (${entry.definitions[0]?.slice(0, 30)})`,
    entry,
    partOfSpeech: entry.partOfSpeech,
    draft: { ...empty, inputs },
    lookup: await lookUp(inputs.word, queryEntries),
  };
}

// Where the entry gives an input several values, a learner has to choose one.
function withFirstChoices(
  inputs: CardDraft['inputs'],
  { infinitives: [infinitive] = [], root: [root] = [], noun, verb, adjective }: PrefillChoices,
): CardDraft['inputs'] {
  function firsts(choices: Record<string, string[] | undefined>): Record<string, string> {
    return Object.fromEntries(
      Object.entries(choices).flatMap(([key, values]) =>
        values?.[0] === undefined ? [] : [[key, values[0]]],
      ),
    );
  }
  return {
    ...inputs,
    ...(infinitive && { word: infinitive.unpointed ?? '', wordPointed: infinitive.pointed }),
    ...(root !== undefined && { root }),
    noun: { ...inputs.noun, ...firsts(noun) },
    verb: { ...inputs.verb, ...firsts(verb) },
    adjective: { ...inputs.adjective, ...firsts(adjective) },
  };
}

async function fillWord(
  { name, entry, partOfSpeech, draft: { inputs: started, ...rest }, lookup }: Started,
  claude: ClaudeMessages,
): Promise<Graded> {
  const { word, wordPointed } = started;
  const asked = meaningsRequest(
    { partOfSpeech, word, wordPointed, meanings: started.meanings },
    entry,
  );
  const improved = await suggestMeanings(asked, claude);
  const meanings = withMeaningsImproved(started.meanings, asked, improved.meanings, {
    isSaved: false,
    isEntryPicked: true,
  });
  const inputs = { ...started, meanings };

  const examples = await writeExamples(examplesRequest({ ...rest, inputs }, partOfSpeech), claude);

  const fields = fromAnkiFields(noteToSave({ ...rest, inputs, examples }).fieldsWith(new Map()));
  const onCard = filledMeanings(meanings);
  const { homographs } = homographsOf(lookup, {
    word,
    wordPointed,
    partOfSpeech,
    meanings: onCard.map(({ english }) => english),
  });
  const { findings } = await checkNote({ partOfSpeech, fields }, homographs, claude);

  return {
    problems: [
      ...exampleProblems(name, inputs, { held: [], written: examples }),
      ...findings.map(
        ({ field, problem, rewrite }) =>
          `FOUND ${name}: ${field}: ${problem} → ${rewrite ?? 'no rewrite'}`,
      ),
    ],
    lines: [
      `${name}:`,
      ...onCard.map(
        ({ english, preposition }) =>
          `  ${english}${preposition === undefined ? '' : ` [${preposition}]`}`,
      ),
      ...exampleLines(examples),
    ],
  };
}
