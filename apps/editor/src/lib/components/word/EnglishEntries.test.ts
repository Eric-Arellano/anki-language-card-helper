// @vitest-environment jsdom
import type { EnglishMatch } from '@anki-hebrew/card/entry/english-word.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { render, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import EnglishEntries from './EnglishEntries.svelte';

// Whichever words, since how many there are decides what shows.
const matches: EnglishMatch[] = ['כלב', 'שולחן', 'כנף', 'רמקול', 'ספר', 'מים'].map((title) => {
  const candidate = realEntry(title, 'noun');
  return { candidate, definition: candidate.definitions[0] ?? '' };
});

function renderOthers(others: EnglishMatch[], exact: EnglishMatch[] = []) {
  return render(EnglishEntries, {
    english: 'driver',
    exact,
    others,
    onpick: () => {},
  });
}

describe('EnglishEntries', () => {
  test('folds away all but the first four words that only may fit', () => {
    renderOthers(matches);
    const folded = screen.getByText('2 more words').closest('details') as HTMLElement;
    expect(within(folded).getAllByRole('listitem', { hidden: true })).toHaveLength(2);
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(6);
  });

  test('folds nothing away when there are four', () => {
    renderOthers(matches.slice(0, 4));
    expect(screen.queryByText(/more word/)).toBeNull();
  });

  test('folds away no exact match', () => {
    renderOthers([], matches);
    expect(screen.queryByText(/more word/)).toBeNull();
  });

  describe('without an exact match', () => {
    test.each([
      [1, 'This word may fit “driver”. If not,'],
      [2, 'These words may fit “driver”. If none does,'],
    ])('says what to do if none of %i fits', (count, start) => {
      renderOthers(matches.slice(0, count));
      expect(
        screen.getByText(`${start} try another English word, or type the word in Hebrew.`),
      ).toBeTruthy();
    });
  });
});
