import type { Verdict } from '#lib/hebrew-splits/verdicts.ts';
import type { Candidate } from './candidates.ts';
import { candidateHash } from './judge.ts';

/** By hash, so that the first few are a fair sample, and a larger sample holds every smaller one. */
export function inSampleOrder(candidates: readonly Candidate[]): Candidate[] {
  return candidates
    .map((candidate) => ({ candidate, hash: candidateHash(candidate) }))
    .toSorted((a, b) => (a.hash < b.hash ? -1 : 1))
    .map(({ candidate }) => candidate);
}

/** The candidates that no verdict is about, as they are now. */
export function withoutVerdict(
  candidates: readonly Candidate[],
  verdicts: readonly Verdict[],
): Candidate[] {
  const judged = new Set(verdicts.map(({ askedAbout }) => askedAbout));
  return candidates.filter((candidate) => !judged.has(candidateHash(candidate)));
}

/** Every verdict about a candidate as it is now, in the candidates' order. */
export function mergeVerdicts(
  candidates: readonly Candidate[],
  before: readonly Verdict[],
  added: readonly Verdict[],
): Verdict[] {
  const byHash = new Map([...before, ...added].map((verdict) => [verdict.askedAbout, verdict]));
  return candidates.flatMap((candidate) => byHash.get(candidateHash(candidate)) ?? []);
}
