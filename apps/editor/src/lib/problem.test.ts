import { AiError } from '@anki-hebrew/claude/client.ts';
import { describe, expect, test } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { APP_BUG_MESSAGE, describeError, describeFailure, LearnerFacingError } from './problem.ts';

describe('describeError', () => {
  test.each([
    new AddonError({ message: 'This word changed in Anki since you opened it here.' }, 409),
    new LearnerFacingError('Anki no longer has this word.'),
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

test('describeFailure says what could not be done, and why', () => {
  const error = new LearnerFacingError('Anki no longer has this word.');
  expect(describeFailure("Anki couldn't add this word.", error)).toEqual({
    kind: 'failed',
    lead: "Anki couldn't add this word.",
    problem: { message: 'Anki no longer has this word.' },
  });
});
