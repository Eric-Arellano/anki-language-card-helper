// @vitest-environment jsdom

import { AnkiError, AnkiRefusal } from '@anki-hebrew/anki/client.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test, vi } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { readOnlyAnki } from './anki.ts';

function stubFetchReplyingWith(body: unknown, status = 200) {
  const fetch = vi.fn(async (_path: string, _init?: RequestInit) =>
    Response.json(body, { status }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('readOnlyAnki', () => {
  test('posts the action and params to the add-on, and returns the result', async () => {
    const fetch = stubFetchReplyingWith({ result: fieldNames, error: null });
    expect(await readOnlyAnki('modelFieldNames', { modelName: 'Hebrew' })).toEqual(fieldNames);
    expect(fetch).toHaveBeenCalledOnce();
    const [path, init] = fetch.mock.calls[0] ?? [];
    expect(path).toBe('/api/anki/read');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      action: 'modelFieldNames',
      params: { modelName: 'Hebrew' },
    });
  });

  describe('when Anki refuses', () => {
    test('rejects with what Anki said', async () => {
      stubFetchReplyingWith({ result: null, error: 'model was not found: Hebrew 2' });
      await expect(readOnlyAnki('modelFieldNames', { modelName: 'Hebrew 2' })).rejects.toThrow(
        new AnkiRefusal('modelFieldNames', 'model was not found: Hebrew 2'),
      );
    });
  });

  describe('when the add-on refuses the request', () => {
    test('rejects with its refusal, not as an Anki failure', async () => {
      stubFetchReplyingWith({ details: 'The body must be { action, params }' }, 400);
      const refusal = readOnlyAnki('version');
      await expect(refusal).rejects.toThrow(
        new AddonError(
          { details: '/api/anki/read answered 400: The body must be { action, params }' },
          400,
        ),
      );
      await expect(refusal).rejects.not.toBeInstanceOf(AnkiError);
    });
  });

  describe('when the action is a write', () => {
    test('rejects without sending anything', async () => {
      const fetch = stubFetchReplyingWith({ result: 1, error: null });
      await expect(
        // @ts-expect-error The types refuse it too.
        readOnlyAnki('updateNoteFields', { note: { id: 1, fields: {} } }),
      ).rejects.toThrow(new AnkiError('AnkiConnect action not allowed: updateNoteFields'));
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});
