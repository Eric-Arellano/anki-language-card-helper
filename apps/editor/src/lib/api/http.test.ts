import { describe, expect, test, vi } from 'vitest';
import { AddonError, getBlob, getJson, postJsonForReply, sendDelete } from './http.ts';

describe('getJson', () => {
  describe('when the add-on refuses', () => {
    test.each([
      [
        'the learner can act on it',
        Response.json({ message: 'Changed in Anki.' }, { status: 409 }),
        new AddonError({ message: 'Changed in Anki.' }, 409),
      ],
      [
        'it is a bug',
        Response.json({ details: 'Not found' }, { status: 404 }),
        new AddonError({ details: '/api/draft answered 404: Not found' }, 404),
      ],
      [
        'the reply is not one of ours',
        new Response('<html>', { status: 500 }),
        new AddonError({ details: '/api/draft answered 500: no reason given' }, 500),
      ],
    ])('rejects saying so when %s', async (_, response, refusal) => {
      vi.stubGlobal('fetch', async () => response);
      await expect(getJson('/api/draft')).rejects.toEqual(refusal);
    });
  });
});

describe('any other request', () => {
  test.each([
    ['getBlob', () => getBlob('/api/draft')],
    ['postJsonForReply', () => postJsonForReply('/api/draft', null)],
    ['sendDelete', () => sendDelete('/api/draft')],
  ])('rejects when the add-on refuses it: %s', async (_, send) => {
    vi.stubGlobal('fetch', async () => Response.json({ details: 'OSError' }, { status: 500 }));
    await expect(send()).rejects.toEqual(
      new AddonError({ details: '/api/draft answered 500: OSError' }, 500),
    );
  });
});
