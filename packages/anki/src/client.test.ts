import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test, vi } from 'vitest';
import { AnkiError, AnkiRefusal, createAnkiClient, createAnkiReadClient } from './client.ts';

const ANKI_URL = 'http://127.0.0.1:8765';

function stubFetchReplyingWith(body: unknown, status = 200) {
  const fetch = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function firstRequestBody(fetch: ReturnType<typeof stubFetchReplyingWith>): unknown {
  const init = fetch.mock.calls[0]?.at(1) as RequestInit | undefined;
  return JSON.parse(String(init?.body));
}

describe('createAnkiClient', () => {
  describe('when AnkiConnect answers', () => {
    test('posts the action, version 6 and params, and returns the result', async () => {
      const fetch = stubFetchReplyingWith({ result: fieldNames, error: null });
      const anki = createAnkiClient(ANKI_URL);

      expect(await anki('modelFieldNames', { modelName: 'Hebrew' })).toEqual(fieldNames);
      expect(fetch).toHaveBeenCalledWith(
        ANKI_URL,
        expect.objectContaining({ method: 'POST', redirect: 'error' }),
      );
      expect(firstRequestBody(fetch)).toEqual({
        action: 'modelFieldNames',
        version: 6,
        params: { modelName: 'Hebrew' },
      });
    });

    test('rejects with what AnkiConnect said when it refuses', async () => {
      stubFetchReplyingWith({ result: null, error: 'model was not found: No such note type' });
      const refusal = await createAnkiClient(ANKI_URL)('modelFieldNames', {
        modelName: 'No such note type',
      }).catch((error: unknown) => error);
      expect(refusal).toBeInstanceOf(AnkiRefusal);
      expect(refusal).toMatchObject({
        message: 'AnkiConnect refused modelFieldNames: model was not found: No such note type',
        reason: 'model was not found: No such note type',
      });
    });

    test('rejects a result of the wrong shape', async () => {
      stubFetchReplyingWith({ result: 'six', error: null });
      await expect(createAnkiClient(ANKI_URL)('version')).rejects.toThrow(
        new AnkiError('AnkiConnect sent an unexpected result for version'),
      );
    });

    test('rejects a reply that is not an AnkiConnect envelope', async () => {
      vi.stubGlobal('fetch', async () => new Response('<html>'));
      await expect(createAnkiClient(ANKI_URL)('version')).rejects.toThrow(
        new AnkiError('AnkiConnect sent an unexpected reply to version'),
      );
    });

    test('rejects an HTTP error', async () => {
      stubFetchReplyingWith({}, 403);
      await expect(createAnkiClient(ANKI_URL)('version')).rejects.toThrow(
        new AnkiError('AnkiConnect answered 403 to version'),
      );
    });
  });

  describe('when Anki is closed', () => {
    test('rejects saying so', async () => {
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('fetch failed');
      });
      await expect(createAnkiClient(ANKI_URL)('version')).rejects.toThrow(
        new AnkiError(
          "Anki isn't answering. Open Anki, and make sure it has the AnkiConnect add-on.",
        ),
      );
    });
  });
});

describe('createAnkiReadClient', () => {
  test("sends the action and params over the transport, and checks the reply as AnkiConnect's", async () => {
    const transport = vi.fn(async () => ({ result: fieldNames, error: null }));
    const anki = createAnkiReadClient(transport);
    expect(await anki('modelFieldNames', { modelName: 'Hebrew' })).toEqual(fieldNames);
    expect(transport).toHaveBeenCalledWith('modelFieldNames', { modelName: 'Hebrew' });
  });

  test('rejects a result of the wrong shape', async () => {
    const anki = createAnkiReadClient(async () => ({ result: 'six', error: null }));
    await expect(anki('version')).rejects.toThrow(
      new AnkiError('AnkiConnect sent an unexpected result for version'),
    );
  });

  describe('when the action is not a read on the allowlist', () => {
    test.each([
      'addNote',
      'updateNoteFields',
      'storeMediaFile',
      'deleteNotes',
      '__proto__',
      'constructor',
    ])('refuses %s without sending anything', async (action) => {
      const transport = vi.fn(async () => ({ result: null, error: null }));
      const anki = createAnkiReadClient(transport);
      // @ts-expect-error The types refuse it too.
      await expect(anki(action)).rejects.toThrow(
        new AnkiError(`AnkiConnect action not allowed: ${action}`),
      );
      expect(transport).not.toHaveBeenCalled();
    });
  });
});
