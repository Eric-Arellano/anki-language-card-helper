import { expect, type Page } from '@playwright/test';
import {
  choosePartOfSpeech,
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
  await expect(hints(page).getByText('Type the word and a meaning first.')).toBeVisible();
  await waitForOtherReadings(page);
  await expectScreenshots(suggestButton(page), 'suggest-waits-for-a-meaning');
});

test('example-help', async ({ page }) => {
  await startSefer(page);
  await hints(page).getByText('For example').first().click();
  await expectScreenshots(field(page, 'Writing hint'), 'example-help');
});

// An English hint reads left to right even when it starts with a Hebrew word.
test('english-hint-starting-in-hebrew', async ({ page }) => {
  await startSefer(page);
  await hints(page).getByLabel('Writing hint').fill('ספר you read, not a barber.');
  await expectScreenshots(field(page, 'Writing hint'), 'english-hint-starting-in-hebrew');
});

test('example-without-the-word', async ({ page }) => {
  await startSefer(page);
  await hints(page).getByLabel('Example 1 in Hebrew').fill('קראתי משהו טוב');
  await hints(page).getByLabel('Example 1 in English').fill('I read something good');
  await expect(hints(page).getByText("This example doesn't use any form of")).toBeVisible();
  await expectScreenshots(field(page, 'Example 1 in Hebrew'), 'example-without-the-word');
});

test('changes-to-a-note', async ({ page }) => {
  // The samples hold גדול, with a hint and examples.
  await openNoteFromDeck(page, 'גדול');
  await hints(page).getByLabel('Writing hint').fill('big in size');
  await hints(page).getByRole('button', { name: 'Remove example 1' }).click();
  await expect(hints(page).getByText('Removed:').first()).toBeVisible();
  await expectScreenshots(hints(page), 'changes-to-a-note');
});

test('example-edited-after-one-removed', async ({ page }) => {
  await openNoteFromDeck(page, 'גדול');
  await hints(page).getByRole('button', { name: 'Remove example 1' }).click();
  await hints(page).getByLabel('Example 1 in English').fill('She is a great singer.');
  await expect(hints(page).getByText('Was “She is a great [important] singer.”')).toBeVisible();
  await expectScreenshots(field(page, 'Example 1 in Hebrew'), 'example-edited-after-one-removed');
});

test.describe('with Claude suggesting for סֵפֶר', () => {
  test.use({ anki: { scenario: 'claude-suggest-sefer' } });

  test('suggested', async ({ page }) => {
    await startSefer(page);
    await hints(page).getByRole('button', { name: 'Suggest with Claude' }).click();
    await expect(hints(page).getByText('Suggested').first()).toBeVisible();
    await expectScreenshots(hints(page), 'suggested');
  });
});

// A refused key would turn Claude off, and hide the button.
test.describe('with Claude answering another question', () => {
  test.use({ anki: { scenario: 'claude-meanings-kelev' } });

  test('suggest-failed', async ({ page }) => {
    await startSefer(page);
    await hints(page).getByRole('button', { name: 'Suggest with Claude' }).click();
    await expect(hints(page).getByText("Claude couldn't suggest hints and examples")).toBeVisible();
    await expectScreenshots(suggestButton(page), 'suggest-failed');
  });
});

test('reading-hint-drafted', async ({ page }) => {
  await startSefer(page);
  await field(page, 'Reading hint').getByText('How to write your own hint').click();
  await expectScreenshots(field(page, 'Reading hint'), 'reading-hint-drafted');
});

test('other-readings-without-a-hint', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אוכל');
  await pickWiktionaryEntry(page, /food/);
  // A verb in each tense a reading can have.
  await expect(hints(page).getByText(/the past tense of/)).toBeVisible();
  await expect(hints(page).getByText(/the present tense of/)).toBeVisible();
  await hints(page).getByLabel('Reading hint').fill('');
  await expect(hints(page).getByRole('button', { name: /^Use the draft/ })).toBeVisible();
  await expectScreenshots(field(page, 'Reading hint'), 'other-readings-without-a-hint');
});

test('other-readings-with-a-hint', async ({ page }) => {
  await startSefer(page);
  await hints(page).getByLabel('Reading hint').fill('קראתי ספר');
  await expect(hints(page).getByText("Make sure your hint doesn't also fit")).toBeVisible();
  await expectScreenshots(field(page, 'Reading hint'), 'other-readings-with-a-hint');
});

test.describe('with מכונית and אוטו, two words for “car”', () => {
  test.use({ anki: { scenario: 'same-meaning' } });

  test('same-meaning-without-a-hint', async ({ page }) => {
    await startCar(page);
    await expectScreenshots(field(page, 'Writing hint'), 'same-meaning-without-a-hint');
  });

  test('same-meaning-told-apart-by-meaning', async ({ page }) => {
    await startCar(page);
    await typeEnglishMeaning(page, 'car (any vehicle)');
    await expect(
      hints(page).getByText('Make sure your English meaning tells your word apart from:'),
    ).toBeVisible();
    await expectScreenshots(field(page, 'Writing hint'), 'same-meaning-told-apart-by-meaning');
  });

  test('same-meaning-with-a-hint', async ({ page }) => {
    await startCar(page);
    await hints(page).getByLabel('Writing hint').fill('the formal word');
    await expect(
      hints(page).getByText('Make sure your hint tells your word apart from:'),
    ).toBeVisible();
    await expectScreenshots(field(page, 'Writing hint'), 'same-meaning-with-a-hint');
  });
});

// As the recorded suggestions for סֵפֶר were asked for.
async function startSefer(page: Page) {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  await waitForOtherReadings(page);
}

// So no capture is taken before the search for them answers.
async function waitForOtherReadings(page: Page) {
  await expect(hints(page).getByText('could also be read as:')).toBeVisible();
}

async function startCar(page: Page) {
  await typeWordIntoNewCard(page, 'רכב');
  await choosePartOfSpeech(page, 'Noun');
  await typeEnglishMeaning(page, 'car');
  await expect(hints(page).getByText('Your deck has other words for this English')).toBeVisible();
}

function hints(page: Page) {
  return sectionTitled(page, 'Hints and examples');
}

// With its label and help above it, and what the editor says about it below.
function field(page: Page, label: 'Writing hint' | 'Reading hint' | 'Example 1 in Hebrew') {
  // A click anywhere in one gives it the focus.
  return hints(page)
    .locator('div[tabindex="-1"]')
    .filter({ has: page.getByLabel(label, { exact: true }) });
}

// With the line under it.
function suggestButton(page: Page) {
  return hints(page).getByRole('button', { name: 'Suggest with Claude' }).locator('..');
}
