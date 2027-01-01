import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import { claudeMessage, textBlock } from '@anki-hebrew/claude/testing/fake-claude.ts';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { Candidate, CandidateWord } from './candidates.ts';
import { candidateHash, judge } from './judge.ts';
import { candidateFor, fixtureCandidates } from './testing.ts';

let walk: Candidate;
let findWord: (word: string) => Promise<CandidateWord | undefined>;
let remove: () => void;
beforeAll(async () => {
  const fixture = await fixtureCandidates();
  walk = candidateFor(fixture.candidates, 'to walk');
  ({ findWord, remove } = fixture);
});
afterAll(() => remove());

function claudeAnswering(...answers: unknown[]) {
  const create = vi.fn<ClaudeMessages['create']>();
  for (const answer of answers) {
    create.mockResolvedValueOnce(claudeMessage('end_turn', [textBlock(JSON.stringify(answer))]));
  }
  return { create };
}

const ON_FOOT = { word: 'ללכת', part: 'on foot, to get somewhere' };
const FOR_FUN = { word: 'טייל', part: 'for pleasure' };
const SPLIT = { verdict: 'split', words: [ON_FOOT, FOR_FUN] };

describe('judge', () => {
  function verdict(rest: object) {
    return { english: 'to walk', askedAbout: candidateHash(walk), ...rest };
  }

  test('records a split that the second request finds right', async () => {
    const claude = claudeAnswering(SPLIT, { problem: null });
    expect(await judge(walk, claude, findWord)).toEqual({ verdict: verdict(SPLIT) });
  });

  test('records a split that the second request disputes as neither', async () => {
    const problem = 'Both are said of a walk in the park.';
    const claude = claudeAnswering(SPLIT, { problem });
    expect(await judge(walk, claude, findWord)).toEqual({
      verdict: verdict({ verdict: 'neither' }),
      dispute: problem,
    });
  });

  test.each(['synonyms', 'neither'])('asks nothing more about %s', async (answered) => {
    const claude = claudeAnswering({ verdict: answered, words: [] });
    expect(await judge(walk, claude, findWord)).toEqual({
      verdict: verdict({ verdict: answered }),
    });
    expect(claude.create).toHaveBeenCalledTimes(1);
  });

  test('keeps a word that Claude adds only if the dictionary has it', async () => {
    const sit = { word: 'לשבת', part: 'not at all' };
    const claude = claudeAnswering(
      { verdict: 'split', words: [ON_FOOT, sit, { word: 'גלשן', part: 'on water' }] },
      { problem: null },
    );
    expect(await judge(walk, claude, findWord)).toEqual({
      verdict: verdict({ verdict: 'split', words: [ON_FOOT, sit] }),
    });
    // The second request also sees the word that this leaves out, which may be the more usual one.
    const [, review] = claude.create.mock.calls.map(([request]) => request.messages[0]?.content);
    expect(review).toMatch(/leaves out:\n\nטייל\n.*to hike, to walk/);
  });

  test.each([
    ['too few words are usable', [ON_FOOT, { word: 'גלשן', part: 'on water' }]],
    ['a part has brackets of its own', [ON_FOOT, { ...FOR_FUN, part: 'a walk (for fun)' }]],
    ['two parts are alike', [ON_FOOT, { ...FOR_FUN, part: ON_FOOT.part }]],
    ['a part says only how formal the word is', [ON_FOOT, { ...FOR_FUN, part: 'formal' }]],
  ])('pays for no second request when %s', async (_, words) => {
    const claude = claudeAnswering({ verdict: 'split', words });
    expect(await judge(walk, claude, findWord)).toEqual({
      verdict: verdict({ verdict: 'neither' }),
    });
    expect(claude.create).toHaveBeenCalledTimes(1);
  });
});
