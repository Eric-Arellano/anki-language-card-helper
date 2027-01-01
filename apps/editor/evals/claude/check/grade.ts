import type { FieldKey } from '@anki-hebrew/anki/note-type.ts';
import type { NoteCheck } from '#lib/ai/check.ts';
import type { Graded } from '../graded.ts';
import type { CheckCase } from './cases.ts';

export function gradeCheck({ name, faults }: CheckCase, { findings }: NoteCheck): Graded {
  const flagged = new Set<FieldKey>(findings.map(({ field }) => field));
  const missed = faults.filter(({ field }) => !flagged.has(field));
  const unexpected = findings.filter(({ field }) => !faults.some((fault) => fault.field === field));
  const wrongFixes = faults.flatMap(({ field, fix }) => {
    const rewrites = findings.flatMap((finding) =>
      finding.field === field ? [finding.rewrite ?? 'no rewrite'] : [],
    );
    return fix === undefined || rewrites.length === 0 || rewrites.some((text) => text.includes(fix))
      ? []
      : [`WRONG FIX ${name}: ${field}: ${rewrites.join(' / ')}, not ${fix}`];
  });
  return {
    problems: [
      ...(missed.length === 0
        ? []
        : [`MISSED ${name}: ${missed.map(({ field }) => field).join(', ')}`]),
      ...wrongFixes,
      ...unexpected.map(
        ({ field, problem }) =>
          `${faults.length === 0 ? 'FALSE ALARM' : 'ALSO'} ${name}: ${field}: ${problem}`,
      ),
    ],
    lines: [
      `${name}:`,
      ...findings.map(({ field, problem, rewrite }) => `  ${field}: ${problem} → ${rewrite ?? ''}`),
    ],
  };
}
