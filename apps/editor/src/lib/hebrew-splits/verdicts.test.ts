import { expect, test } from 'vitest';
import verdicts from './verdicts.json' with { type: 'json' };
import { areToldApart, type Verdict } from './verdicts.ts';

// The script checks what Claude answers, but not an edit by hand.
test('each split in verdicts.json has words that their parts tell apart', () => {
  const unclear = (verdicts as Verdict[]).filter(
    (verdict) =>
      verdict.verdict === 'split' &&
      (verdict.words.length < 2 || !areToldApart(verdict.english, verdict.words)),
  );
  expect(unclear).toEqual([]);
});
