import { expect, type Page } from '@playwright/test';
import {
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('suggest-waits-for-a-meaning', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await page.getByRole('checkbox', { name: 'book', exact: true }).uncheck();
  await expect(examples(page).getByText('Type the word and a meaning first.')).toBeVisible();
  await expectScreenshots(suggestButton(page), 'suggest-waits-for-a-meaning');
});

test('example-help', async ({ page }) => {
  await startSefer(page);
  await examples(page).getByText('For example').click();
  await expectScreenshots(examples(page), 'example-help');
});

test('example-without-the-word', async ({ page }) => {
  await startSefer(page);
  await examples(page).getByLabel('Example 1 in Hebrew').fill('קראתי משהו טוב');
  await examples(page).getByLabel('Example 1 in English').fill('I read something good');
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

test.describe('with Claude suggesting for סֵפֶר', () => {
  test.use({ anki: { scenario: 'claude-suggest-sefer' } });

  test('suggested', async ({ page }) => {
    await startSefer(page);
    await examples(page).getByRole('button', { name: 'Suggest with Claude' }).click();
    await expect(examples(page).getByText('Suggested').first()).toBeVisible();
    await expectScreenshots(examples(page), 'suggested');
  });
});

// A refused key would turn Claude off, and hide the button.
test.describe('with Claude answering another question', () => {
  test.use({ anki: { scenario: 'claude-meanings-kelev' } });

  test('suggest-failed', async ({ page }) => {
    await startSefer(page);
    await examples(page).getByRole('button', { name: 'Suggest with Claude' }).click();
    await expect(examples(page).getByText("Claude couldn't suggest examples")).toBeVisible();
    await expectScreenshots(suggestButton(page), 'suggest-failed');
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
  return sectionTitled(page, 'Examples');
}

// With the line under it.
function suggestButton(page: Page) {
  return examples(page).getByRole('button', { name: 'Suggest with Claude' }).locator('..');
}
