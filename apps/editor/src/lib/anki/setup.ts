import type { AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { DECK, FIELD_NAMES, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';

// What stops a save to this Anki, in the learner's words, and in a developer's for Copy details.
export type SetupProblem = { message: string; details?: string };

export type AnkiSetup = {
  // The note type's fields in Anki's order, or in `FIELD_NAMES`' order when Anki has no note type.
  fieldOrder: readonly string[];
  problem: SetupProblem | undefined;
};

const MANAGE_NOTE_TYPES = 'Tools › Manage Note Types';
const OTHERWISE = `Otherwise, import the ${DECK} starter deck into Anki.`;

/** Whether Anki's deck and note type are as a save needs them. A save skips a field that the note
 * type lacks without an error, so a renamed field would lose what the learner typed in it. */
export async function checkAnkiSetup(anki: AnkiReadClient): Promise<AnkiSetup> {
  const [deckNames, noteTypeNames] = await Promise.all([anki('deckNames'), anki('modelNames')]);
  const liveFieldNames = noteTypeNames.includes(NOTE_TYPE)
    ? await anki('modelFieldNames', { modelName: NOTE_TYPE })
    : undefined;
  return {
    fieldOrder: liveFieldNames ?? FIELD_NAMES,
    problem: findProblem(deckNames, liveFieldNames),
  };
}

function findProblem(
  deckNames: readonly string[],
  liveFieldNames: readonly string[] | undefined,
): SetupProblem | undefined {
  if (!deckNames.includes(DECK)) {
    return {
      message: `Anki has no deck named “${DECK}”. If you renamed that deck, rename it “${DECK}” again. ${OTHERWISE}`,
    };
  }
  if (liveFieldNames === undefined) {
    return {
      message: `Anki has no note type named “${NOTE_TYPE}”. If you renamed that note type, rename it “${NOTE_TYPE}” again in “${MANAGE_NOTE_TYPES}”. ${OTHERWISE}`,
    };
  }
  return fieldsProblem({
    missingFromAnki: FIELD_NAMES.filter((name) => !liveFieldNames.includes(name)),
    unexpectedInAnki: liveFieldNames.filter((name) => !FIELD_NAMES.includes(name)),
  });
}

function fieldsProblem({
  missingFromAnki,
  unexpectedInAnki,
}: {
  missingFromAnki: readonly string[];
  unexpectedInAnki: readonly string[];
}): SetupProblem | undefined {
  if (missingFromAnki.length === 0 && unexpectedInAnki.length === 0) return undefined;
  const noteType = `Anki's “${NOTE_TYPE}” note type`;
  const missing =
    missingFromAnki.length > 0 && `${noteType} has no ${fieldsNamed(missingFromAnki)}.`;
  const unexpected =
    unexpectedInAnki.length > 0 &&
    `${missing ? 'It also' : noteType} has ${unexpectedInAnki.length === 1 ? 'a ' : ''}${fieldsNamed(unexpectedInAnki)} that the card helper doesn't know.`;
  const mismatches = [
    missingFromAnki.length > 0 && `missing from Anki: ${missingFromAnki.join(', ')}`,
    unexpectedInAnki.length > 0 && `not in note-type.ts: ${unexpectedInAnki.join(', ')}`,
  ].filter(Boolean);
  return {
    message: [
      missing,
      unexpected,
      'If you renamed a field, rename that field back in Anki.',
      `Choose “${MANAGE_NOTE_TYPES}”, select “${NOTE_TYPE}” and click “Fields”.`,
      'Otherwise, click “Copy details”, then send the details to whoever told you about the card helper.',
    ]
      .filter(Boolean)
      .join(' '),
    details: `packages/anki/src/note-type.ts and the ${NOTE_TYPE} note type disagree on fields (${mismatches.join('; ')})`,
  };
}

function fieldsNamed(names: readonly string[]): string {
  const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(
    names.map((name) => `“${name}”`),
  );
  return `${names.length === 1 ? 'field' : 'fields'} named ${list}`;
}
