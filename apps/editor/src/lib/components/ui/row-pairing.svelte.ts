import { type Held, pairRows, type RowPairing } from '@anki-hebrew/card/note/changed-from.ts';
import { untrack } from 'svelte';

/** Which of Anki's rows each row of a list is marked against, and which the learner removed. */
export function createRowPairing<Row extends object>({
  held,
  rows,
  fields,
  isBlank,
}: {
  held: () => Held<readonly Row[]>;
  rows: () => readonly Row[];
  fields: (row: Row) => readonly string[];
  isBlank: (row: Row) => boolean;
}) {
  // Each row's index when Anki's version was last loaded or saved, when the rows lined up with it.
  const began = $derived(
    held() && untrack(() => new Map(rows().map((row, index) => [row, index]))),
  );
  const pairing = $derived.by(() => {
    const heldRows = held();
    return (
      heldRows && pairRows(heldRows, rows(), { fields, isBlank, began: (row) => began?.get(row) })
    );
  });

  return {
    /** `undefined` for a new word, which has nothing to mark. */
    get current(): RowPairing<Row> | undefined {
      return pairing;
    },
  };
}
