import { describe, expect, test } from 'vitest';
import { blockerMessage, cardsNamed, type SaveBlocker } from './save-messages.ts';

describe('blockerMessage', () => {
  test.each<[SaveBlocker, string]>([
    [
      { kind: 'setupProblem' },
      "Anki can't take this word until you fix the problem at the top of the page.",
    ],
    [{ kind: 'untouched' }, 'Fill in the starred fields.'],
    [
      {
        kind: 'needed',
        inputs: [
          { input: 'word', name: 'Word' },
          { input: 'binyan', name: 'binyan' },
        ],
      },
      'Still needed: Word, binyan',
    ],
    [{ kind: 'lookingUpReadings' }, 'Checking whether your word needs a hint.'],
    [{ kind: 'unchanged' }, 'No changes to save.'],
  ])('for %o says %s', (blocker, message) => {
    expect(blockerMessage(blocker)).toBe(message);
  });
});

describe('cardsNamed', () => {
  test('names one card', () => {
    expect(cardsNamed(['Tricky form 1'])).toBe('one card: Tricky form 1');
  });

  test('counts and lists several', () => {
    expect(cardsNamed(['Reading', 'Writing', 'Listening'])).toBe(
      'three cards: Reading, Writing, and Listening',
    );
  });
});
