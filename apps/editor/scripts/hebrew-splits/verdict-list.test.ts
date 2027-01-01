import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Verdict } from '#lib/hebrew-splits/verdicts.ts';
import type { Candidate } from './candidates.ts';
import { candidateHash } from './judge.ts';
import { candidateFor, fixtureCandidates } from './testing.ts';
import { inSampleOrder, mergeVerdicts, withoutVerdict } from './verdict-list.ts';

let candidates: Candidate[];
let walk: Candidate;
let remove: () => void;
beforeAll(async () => {
  ({ candidates, remove } = await fixtureCandidates());
  walk = candidateFor(candidates, 'to walk');
});
afterAll(() => remove());

function neither(candidate: Candidate): Verdict {
  return {
    english: candidate.english,
    askedAbout: candidateHash(candidate),
    verdict: 'neither',
  };
}

// As a newer dictionary would have it.
function withoutLastWord({ english, words }: Candidate): Candidate {
  return { english, words: words.slice(0, -1) };
}

describe('withoutVerdict', () => {
  test('leaves out a candidate that has a verdict', () => {
    expect(withoutVerdict(candidates, [neither(walk)])).toEqual(
      candidates.filter((candidate) => candidate !== walk),
    );
  });

  test('asks again about one that changed since', () => {
    const changed = withoutLastWord(walk);
    expect(withoutVerdict([changed], [neither(walk)])).toEqual([changed]);
  });
});

describe('mergeVerdicts', () => {
  test('keeps the verdicts from before, in the candidates’ order', () => {
    const [first, second] = candidates.map(neither);
    if (first === undefined || second === undefined) throw new Error('Too few candidates');
    expect(mergeVerdicts(candidates, [second], [first])).toEqual([first, second]);
  });

  test('drops a verdict about what is no longer a candidate', () => {
    expect(mergeVerdicts([withoutLastWord(walk)], [neither(walk)], [])).toEqual([]);
  });
});

test('inSampleOrder doesn’t depend on the order it is given', () => {
  expect(inSampleOrder(candidates.toReversed())).toEqual(inSampleOrder(candidates));
});
