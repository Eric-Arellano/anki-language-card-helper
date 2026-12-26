import { FIELD_NAMES } from '@anki-hebrew/anki/note-type.ts';
import { fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { checkAnkiSetup } from './setup.ts';

function ankiWithFields(liveFieldNames: string[]) {
  return fakeAnki({
    deckNames: () => ['Default', 'Hebrew'],
    modelNames: () => ['Basic', 'Hebrew'],
    modelFieldNames: () => liveFieldNames,
  });
}

describe('checkAnkiSetup', () => {
  describe('when Anki matches the note type', () => {
    test('finds no problem', async () => {
      const { anki, calls } = ankiWithFields(fieldNames);
      expect(await checkAnkiSetup(anki)).toEqual({ fieldOrder: fieldNames, problem: undefined });
      expect(calls).toContainEqual({ action: 'modelFieldNames', params: { modelName: 'Hebrew' } });
    });

    test("follows Anki's field order", async () => {
      const reversed = [...fieldNames].reverse();
      const { anki } = ankiWithFields(reversed);
      expect(await checkAnkiSetup(anki)).toEqual({ fieldOrder: reversed, problem: undefined });
    });
  });

  describe('when the deck and note type are missing', () => {
    test('names the deck first, without asking for fields', async () => {
      const { anki, calls } = fakeAnki({
        deckNames: () => ['Default'],
        modelNames: () => ['Basic'],
      });
      expect(await checkAnkiSetup(anki)).toEqual({
        fieldOrder: FIELD_NAMES,
        problem: {
          message:
            'Anki has no deck named “Hebrew”. If you renamed that deck, rename it “Hebrew” again. Otherwise, import the Hebrew starter deck into Anki.',
        },
      });
      expect(calls.map((call) => call.action)).not.toContain('modelFieldNames');
    });
  });

  describe('when only the note type is missing', () => {
    test("names it, and follows note-type.ts's field order", async () => {
      const { anki } = fakeAnki({
        deckNames: () => ['Default', 'Hebrew'],
        modelNames: () => ['Basic'],
      });
      expect(await checkAnkiSetup(anki)).toEqual({
        fieldOrder: FIELD_NAMES,
        problem: {
          message:
            'Anki has no note type named “Hebrew”. If you renamed that note type, rename it “Hebrew” again in “Tools › Manage Note Types”. Otherwise, import the Hebrew starter deck into Anki.',
        },
      });
    });
  });

  describe('when the fields have drifted', () => {
    test('names a renamed field on both sides', async () => {
      const { anki } = ankiWithFields(
        fieldNames.map((name) => (name === 'Notes' ? 'Comments' : name)),
      );
      expect((await checkAnkiSetup(anki)).problem).toEqual({
        message:
          "Anki's “Hebrew” note type has no field named “Notes”. It also has a field named “Comments” that the card helper doesn't know. " +
          'If you renamed a field, rename that field back in Anki. Choose “Tools › Manage Note Types”, select “Hebrew” and click “Fields”. ' +
          'Otherwise, click “Copy details”, then send the details to whoever told you about the card helper.',
        details:
          'packages/anki/src/note-type.ts and the Hebrew note type disagree on fields (missing from Anki: Notes; not in note-type.ts: Comments)',
      });
    });

    test('leaves out a side that has no drift, and lists several fields', async () => {
      const { anki } = ankiWithFields([...fieldNames, 'Comments', 'Tags']);
      expect((await checkAnkiSetup(anki)).problem).toEqual({
        message:
          "Anki's “Hebrew” note type has fields named “Comments” and “Tags” that the card helper doesn't know. " +
          'If you renamed a field, rename that field back in Anki. Choose “Tools › Manage Note Types”, select “Hebrew” and click “Fields”. ' +
          'Otherwise, click “Copy details”, then send the details to whoever told you about the card helper.',
        details:
          'packages/anki/src/note-type.ts and the Hebrew note type disagree on fields (not in note-type.ts: Comments, Tags)',
      });
    });
  });
});
