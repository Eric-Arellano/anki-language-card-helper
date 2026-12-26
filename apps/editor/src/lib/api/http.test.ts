import { describe, expect, test, vi } from 'vitest';
import { APP_BUG_MESSAGE, describeError } from '#lib/problem.ts';
import { getJson } from './http.ts';

describe('getJson', () => {
  describe('when the add-on refuses', () => {
    test.each([
      [
        'the learner can act on it',
        Response.json({ message: 'Changed in Anki.' }, { status: 409 }),
        { message: 'Changed in Anki.' },
      ],
      [
        'it is a bug',
        Response.json({ details: 'Not found' }, { status: 404 }),
        { message: APP_BUG_MESSAGE, details: 'AddonError: /api/draft answered 404: Not found' },
      ],
      [
        'the reply is not one of ours',
        new Response('<html>', { status: 500 }),
        {
          message: APP_BUG_MESSAGE,
          details: 'AddonError: /api/draft answered 500: no reason given',
        },
      ],
    ])('says so when %s', async (_, response, problem) => {
      vi.stubGlobal('fetch', async () => response);
      const error = await getJson('/api/draft').catch((refusal: unknown) => refusal);
      expect(describeError(error)).toEqual(problem);
    });
  });
});
