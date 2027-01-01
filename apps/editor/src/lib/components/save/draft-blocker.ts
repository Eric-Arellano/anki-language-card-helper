import { type CardDraft, isUntouched } from '@anki-hebrew/card/draft.ts';
import type { EntryPick } from '@anki-hebrew/card/entry/entry-pick.ts';
import { unansweredForms } from '@anki-hebrew/card/grammar/needs.ts';
import { inputName } from '@anki-hebrew/card/input-names.ts';
import { missingInputs } from '@anki-hebrew/card/inputs.ts';
import type { AnkiSetup } from '#lib/api/anki/setup.ts';
import type { NeededInput, SaveBlocker } from '#lib/save-messages.ts';
import type { ReadingHintState } from '../fields/reading-hint.svelte.ts';

/** Why `draft` can't be saved yet, or `undefined` once it can. */
export function draftBlocker(
  draft: CardDraft,
  picked: EntryPick | undefined,
  ankiSetup: AnkiSetup,
  readingHint: Pick<ReadingHintState, 'isMissing' | 'isPending'>,
): SaveBlocker | undefined {
  if (ankiSetup.problem !== undefined) return { kind: 'setupProblem' };
  if (isUntouched(draft)) return { kind: 'untouched' };
  const inputs: NeededInput[] = [
    ...missingInputs(draft.inputs).map((input) => ({
      input,
      name: inputName(input, draft.inputs),
    })),
    ...(picked === undefined ? [] : unansweredForms(draft.inputs, picked)).map(({ key, name }) => ({
      input: key,
      name: name.one,
    })),
    ...(readingHint.isMissing ? [{ input: 'readingHint' as const, name: 'reading hint' }] : []),
  ];
  if (inputs.length > 0) return { kind: 'needed', inputs };
  return readingHint.isPending ? { kind: 'lookingUpReadings' } : undefined;
}
