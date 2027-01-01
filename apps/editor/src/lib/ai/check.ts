// Claude's review of a whole note before it's saved. It advises, and never changes a field: each
// finding names a field, and the learner applies any rewrite by hand.

import { FIELDS, type FieldKey } from '@anki-hebrew/anki/note-type.ts';
import type { Homograph } from '@anki-hebrew/card/reading-hint/homographs.ts';
import { askForStructured, type ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import { hasNiqqud } from '@anki-hebrew/hebrew/spelling/marks.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { type CheckAnswer, checkPrompt, JUDGED_FIELDS, type JudgedField } from './check-prompt.ts';
import { type CheckRequest, fieldTexts } from './note-text.ts';
import { REQUEST_SETTINGS } from './settings.ts';

// `rewrite` is plain text, which the learner applies by hand.
export type Finding = { field: FieldKey; problem: string; rewrite?: string };

export type NoteCheck = { findings: Finding[] };

const KEY_BY_NAME = new Map<string, JudgedField>(
  JUDGED_FIELDS.map((key) => [FIELDS[key].name, key]),
);

// Plain text, since the review shows it as it is.
function isOneLineWithoutTags(text: string): boolean {
  return text.trim() !== '' && !/[<>\r\n]/.test(text);
}

// Compared after NFC, with runs of space as one and any dash between spaces as an em dash, so an
// example's rewrite compares with its line as `fieldTexts` gives it.
function comparable(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/ [-–—] /g, ' — ')
    .trim();
}

// A rewrite that leaves its text as it is fixes nothing, so its problem is a false alarm. An
// example's rewrite is one whole example, so repeating any line is a no-op. Any other field's
// rewrite may keep one line and drop the rest, like `book` for `book` and `barber`, so only a
// rewrite of the whole field is.
function repeatsField(field: JudgedField, rewrite: string, text: string): boolean {
  const lines = field === 'examples' ? text.split('\n') : [text];
  return lines.some((line) => isSamePointedText(comparable(line), comparable(rewrite)));
}

/**
 * The findings in `answer` that name a field the note holds text in. A rewrite that isn't a plain
 * line, or carries niqqud, which a model can't be trusted to point, is dropped from its finding.
 */
export function toNoteCheck(answer: CheckAnswer, request: CheckRequest): NoteCheck {
  const texts = fieldTexts(request);
  const findings = answer.findings.flatMap(({ field: name, problem, rewrite }): Finding[] => {
    const field = KEY_BY_NAME.get(name);
    const text = field === undefined ? undefined : texts[field];
    if (field === undefined || text === undefined || !isOneLineWithoutTags(problem)) return [];
    if (rewrite != null && repeatsField(field, rewrite, text)) return [];
    const keepsRewrite = rewrite != null && isOneLineWithoutTags(rewrite) && !hasNiqqud(rewrite);
    return [
      { field, problem: problem.trim(), ...(keepsRewrite ? { rewrite: rewrite.trim() } : {}) },
    ];
  });
  return { findings };
}

export async function checkNote(
  request: CheckRequest,
  homographs: readonly Homograph[],
  messages: ClaudeMessages,
): Promise<NoteCheck> {
  return toNoteCheck(
    await askForStructured(checkPrompt(request, homographs), messages, REQUEST_SETTINGS),
    request,
  );
}
