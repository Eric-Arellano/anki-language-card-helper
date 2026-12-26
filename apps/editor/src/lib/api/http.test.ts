import { AiError } from '@anki-hebrew/claude/client.ts';
import { describe, expect, test, vi } from 'vitest';
import { APP_BUG_MESSAGE, describeError, getJson, LearnerError, RouteError } from './http.ts';

describe('describeError', () => {
  test.each([
    new RouteError({ message: 'This word changed in Anki since you opened it here.' }, 409),
    new LearnerError('Anki no longer has this word.'),
    new AiError('Claude declined to answer.'),
  ])('gives a message the learner can act on as it is: %o', (error) => {
    expect(describeError(error)).toEqual({ message: error.message });
  });

  test('calls any other error a bug, and keeps what it said for the details', () => {
    expect(describeError(new TypeError('not a function'))).toEqual({
      message: APP_BUG_MESSAGE,
      details: 'TypeError: not a function',
    });
  });
});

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
        { message: APP_BUG_MESSAGE, details: 'RouteError: /api/draft answered 404: Not found' },
      ],
      [
        'the reply is not one of ours',
        new Response('<html>', { status: 500 }),
        {
          message: APP_BUG_MESSAGE,
          details: 'RouteError: /api/draft answered 500: no reason given',
        },
      ],
    ])('says so when %s', async (_, response, problem) => {
      vi.stubGlobal('fetch', async () => response);
      const error = await getJson('/api/draft').catch((refusal: unknown) => refusal);
      expect(describeError(error)).toEqual(problem);
    });
  });
});
