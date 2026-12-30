import { expect, type Page } from '@playwright/test';
import {
  addExample,
  betterCardsRow,
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  typeEnglishMeaning,
  typeExample,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('waits-for-a-meaning', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await page.getByRole('checkbox', { name: 'book', exact: true }).uncheck();
  await expect(examples(page).getByText('Type the word and a meaning first.')).toBeVisible();
  await expectScreenshots(examples(page), 'waits-for-a-meaning');
});

test.describe('without Claude', () => {
  test.use({ anki: { scenario: 'no-claude-key' } });

  test('without-claude', async ({ page }) => {
    await startSefer(page);
    await expectScreenshots(examples(page), 'without-claude');
  });

  test('write-without-claude', async ({ page }) => {
    await startSefer(page);
    await addExample(page);
    await expectScreenshots(examples(page), 'write-without-claude');
  });
});

test('example-help', async ({ page }) => {
  await startSefer(page);
  await addExample(page);
  await examples(page).getByText('For example').click();
  await expectScreenshots(examples(page), 'example-help');
});

test('example-without-the-word', async ({ page }) => {
  await startSefer(page);
  await typeExample(page, 'קראתי משהו טוב', 'I read something good');
  await expect(examples(page).getByText("This example doesn't use any form of")).toBeVisible();
  await expectScreenshots(examples(page), 'example-without-the-word');
});

test('changes-to-a-note', async ({ page }) => {
  // The samples hold גדול, with examples.
  await openNoteFromDeck(page, 'גדול');
  await examples(page).getByRole('button', { name: 'Remove example 1' }).click();
  await expect(examples(page).getByText('Removed:').first()).toBeVisible();
  await expectScreenshots(examples(page), 'changes-to-a-note');
});

test('example-edited-after-one-removed', async ({ page }) => {
  await openNoteFromDeck(page, 'גדול');
  await examples(page).getByRole('button', { name: 'Remove example 1' }).click();
  await examples(page).getByLabel('Example 1 in English').fill('She is a great singer.');
  await expect(examples(page).getByText('Was “She is a great [important] singer.”')).toBeVisible();
  await expectScreenshots(examples(page), 'example-edited-after-one-removed');
});

test.describe('with Claude writing for סֵפֶר', () => {
  test.use({ anki: { scenario: 'claude-suggest-sefer' } });

  test('written-by-claude', async ({ page }) => {
    await startSefer(page);
    await examples(page).getByRole('button', { name: 'Write with Claude' }).click();
    await expect(examples(page).getByText('✓ Written by Claude')).toBeVisible();
    await expectScreenshots(examples(page), 'written-by-claude');
  });
});

// A refused key would turn Claude off, and hide the button.
test.describe('with Claude answering another question', () => {
  test.use({ anki: { scenario: 'claude-meanings-kelev' } });

  test('claude-failed', async ({ page }) => {
    await startSefer(page);
    await examples(page).getByRole('button', { name: 'Write with Claude' }).click();
    await expect(examples(page).getByText("Claude couldn't write examples")).toBeVisible();
    await expectScreenshots(examples(page), 'claude-failed');
  });
});

// As the recorded suggestions for סֵפֶר were asked for.
async function startSefer(page: Page) {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  // Its section moves this one down as it opens.
  await expect(sectionTitled(page, 'Reading hint')).toBeVisible();
}

function examples(page: Page) {
  return betterCardsRow(page, 'Examples');
}
