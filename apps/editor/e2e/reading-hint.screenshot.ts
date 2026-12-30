import { expect, type Page } from '@playwright/test';
import {
  choosePartOfSpeech,
  pickWiktionaryEntry,
  sectionTitled,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('drafted', async ({ page }) => {
  await startSefer(page);
  await expectScreenshots(readingHint(page), 'drafted');
});

test('some-unchecked', async ({ page }) => {
  await startSefer(page);
  await readingHint(page)
    .getByRole('checkbox', { name: /barber/ })
    .uncheck();
  await expect(readingHint(page).getByRole('textbox')).toHaveValue('a noun, not “border”');
  await expectScreenshots(readingHint(page), 'some-unchecked');
});

test('shared-checkbox', async ({ page }) => {
  await startOchel(page);
  await expectScreenshots(readingHint(page), 'shared-checkbox');
});

test('edited', async ({ page }) => {
  await startSefer(page);
  await readingHint(page).getByRole('textbox').fill('קראתי ספר');
  await expect(readingHint(page).getByText("Make sure your hint doesn't also fit")).toBeVisible();
  await readingHint(page).getByText('How to write your own hint').click();
  await expectScreenshots(readingHint(page), 'edited');
});

test('missing', async ({ page }) => {
  await startOchel(page);
  await readingHint(page).getByRole('textbox').fill('');
  await expect(readingHint(page).getByRole('button', { name: /^Use the draft/ })).toBeVisible();
  await expectScreenshots(readingHint(page), 'missing');
});

test('no-hint', async ({ page }) => {
  await startSefer(page);
  for (const checkbox of await readingHint(page).getByRole('checkbox').all()) {
    await checkbox.uncheck();
  }
  await expect(readingHint(page).getByText('Your card will show no hint.')).toBeVisible();
  await expectScreenshots(readingHint(page), 'no-hint');
});

// The learner's own hint, once the word has no other reading to list beside it.
test('not-needed', async ({ page }) => {
  await startSefer(page);
  await readingHint(page).getByRole('textbox').fill('קראתי ספר');
  await page.getByLabel('Hebrew word, without niqqud', { exact: true }).fill('מחברת');
  // Another word undoes the pick, and its part of speech with it.
  await choosePartOfSpeech(page, 'Noun');
  await expect(readingHint(page).getByText('If the Hebrew without niqqud')).toBeVisible();
  await expectScreenshots(readingHint(page), 'not-needed');
});

async function startSefer(page: Page) {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await expect(readingHint(page).getByText('could also be read as:')).toBeVisible();
}

async function startOchel(page: Page) {
  await typeWordIntoNewCard(page, 'אוכל');
  await pickWiktionaryEntry(page, /food/);
  // A verb in each tense a reading can have.
  await expect(readingHint(page).getByText(/the past tense of/)).toBeVisible();
  await expect(readingHint(page).getByText(/the present tense of/)).toBeVisible();
}

function readingHint(page: Page) {
  return sectionTitled(page, 'Reading hint');
}
