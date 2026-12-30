import { expect, type Page } from '@playwright/test';
import {
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  typeEnglishMeaning,
  typeLishmor,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('several-meanings', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await meanings(page).getByRole('button', { name: '+ Another meaning' }).click();
  await typeEnglishMeaning(page, 'a writing', 1);
  await expectScreenshots(list(page), 'several-meanings');
});

test('wiktionary-meanings-unchecked', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  for (const checkbox of await meanings(page).getByRole('checkbox').all()) {
    await checkbox.uncheck();
  }
  await expectScreenshots(list(page), 'wiktionary-meanings-unchecked');
});

test('wiktionary-meanings-beside-a-note', async ({ page }) => {
  await openNoteFromDeck(page, 'כלב');
  await page.getByText(/^Fill blanks from Wiktionary/).click();
  await pickWiktionaryEntry(page, /^dog \(the species/);
  await expect(meanings(page).getByRole('checkbox')).not.toHaveCount(0);
  await expectScreenshots(list(page), 'wiktionary-meanings-beside-a-note');
});

test('wiktionary-meanings-checked', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אמר');
  await pickWiktionaryEntry(page, 'to say, tell');
  await expectScreenshots(meanings(page), 'wiktionary-meanings-checked');
});

test('verb', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await expect(meanings(page).getByText('Wiktionary lists')).toBeVisible();
  await expectScreenshots(meanings(page), 'verb');
});

test.describe('without Claude', () => {
  test.use({ anki: { scenario: 'no-claude-key' } });

  test('verb-without-claude', async ({ page }) => {
    await typeWordIntoNewCard(page, 'חיכה');
    await pickWiktionaryEntry(page, /^to wait/);
    await expect(meanings(page).getByText('Wiktionary lists')).toBeVisible();
    await expectScreenshots(meanings(page), 'verb-without-claude');
  });
});

test('preposition-help', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await meanings(page).getByText('Which preposition?').click();
  await expectScreenshots(meanings(page).locator('details'), 'preposition-help');
});

test('changes-to-a-note', async ({ page }) => {
  // The samples hold ללכת, with four meanings.
  await openNoteFromDeck(page, 'ללכת');
  await typeEnglishMeaning(page, 'to walk');
  await meanings(page).getByRole('button', { name: 'Remove English meaning 2' }).click();
  await expect(meanings(page).getByText('Was “to walk, go”')).toBeVisible();
  await expectScreenshots(list(page), 'changes-to-a-note');
});

test('edited-after-one-removed', async ({ page }) => {
  await openNoteFromDeck(page, 'ללכת');
  await meanings(page).getByRole('button', { name: 'Remove English meaning', exact: true }).click();
  await typeEnglishMeaning(page, 'to happen');
  await expect(meanings(page).getByText('Was “to happen, go on”')).toBeVisible();
  await expectScreenshots(list(page), 'edited-after-one-removed');
});

test('moved-in-a-note', async ({ page }) => {
  await openNoteFromDeck(page, 'ללכת');
  await meanings(page).getByRole('button', { name: 'Move English meaning 2 up' }).click();
  await expect(page.getByRole('textbox', { name: 'English meaning', exact: true })).toHaveValue(
    'to happen, go on',
  );
  await expectScreenshots(list(page), 'moved-in-a-note');
});

test.describe('with מכונית and אוטו, two words for “car”', () => {
  test.use({ anki: { scenario: 'same-meaning' } });

  test('names-other-words', async ({ page }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await typeEnglishMeaning(page, 'car');
    await expect(meanings(page).getByText('Your deck also has')).toBeVisible();
    await expectScreenshots(list(page), 'names-other-words');
  });

  test('brackets-tell-words-apart', async ({ page }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await typeEnglishMeaning(page, 'car (any vehicle)');
    await expect(meanings(page).getByText('Make sure your brackets')).toBeVisible();
    await expectScreenshots(list(page), 'brackets-tell-words-apart');
  });
});

test.describe('with Claude improving the meanings of כלב', () => {
  test.use({ anki: { scenario: 'claude-meanings-kelev' } });

  test('claude-shortened-a-noun', async ({ page }) => {
    await typeWordIntoNewCard(page, 'כלב');
    await pickWiktionaryEntry(page, /^dog \(the species/);
    await improve(page);
    await expect(meanings(page).getByText('Wiktionary: “dog (the species')).toBeVisible();
    await expectScreenshots(meanings(page), 'claude-shortened-a-noun');
  });
});

test.describe('with Claude improving the meanings of לשמור', () => {
  test.use({ anki: { scenario: 'claude-meanings-lishmor' } });

  test('claude-meanings', async ({ page }) => {
    await askAboutLishmor(page);
    await expectScreenshots(list(page), 'claude-meanings');
  });

  // Claude would choose אֶת.
  test('claude-disagrees', async ({ page }) => {
    await typeLishmor(page);
    await meanings(page).getByLabel('Preposition for to keep, guard').selectOption('ב');
    await meanings(page).getByRole('button', { name: '+ Another meaning' }).click();
    await typeEnglishMeaning(page, 'to save', 1);
    await improve(page);
    await expect(meanings(page).getByText('Claude would choose')).toBeVisible();
    await expectScreenshots(meanings(page), 'claude-disagrees');
  });
});

test.describe('with Claude improving the meanings of אמר', () => {
  test.use({ anki: { scenario: 'claude-meanings-amar' } });

  test('claude-reworded-wiktionary', async ({ page }) => {
    await typeWordIntoNewCard(page, 'אמר');
    await pickWiktionaryEntry(page, 'to say, tell');
    // אָמַר has two infinitives, so the learner chooses one.
    await page.getByLabel('Infinitive, without niqqud', { exact: true }).fill('לומר');
    await improve(page);
    await expect(meanings(page).getByText('Wiktionary: “to say, tell”')).toBeVisible();
    await expectScreenshots(list(page), 'claude-reworded-wiktionary');

    await typeEnglishMeaning(page, 'to say aloud');
    await meanings(page).getByRole('button', { name: 'Use this wording: to say, tell' }).click();
    await expect(meanings(page).getByText('Claude, with your edits')).toBeVisible();
    await expectScreenshots(row(page, 0), 'swapped-to-wiktionarys-wording');
  });
});

test.describe('with Claude improving the meanings of ישב', () => {
  test.use({ anki: { scenario: 'claude-meanings-yashav' } });

  test('claude-combined-meanings', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ישב');
    await pickWiktionaryEntry(page, /^to sit, to be in a position/);
    await improve(page);
    await expect(meanings(page).getByText('Combines 2 of')).toBeVisible();
    await expectScreenshots(row(page, 0), 'claude-combined-meanings');

    await meanings(page).getByRole('button', { name: 'Separate' }).click();
    await expect(meanings(page).getByRole('button', { name: 'Combine again' })).toBeFocused();
    await expectScreenshots([row(page, 0), row(page, 1)], 'separated-meanings');
  });
});

// A refused key would turn Claude off, and hide the button.
test.describe('with Claude answering another question', () => {
  test.use({ anki: { scenario: 'claude-suggest-sefer' } });

  test('claude-meanings-failed', async ({ page }) => {
    await typeLishmor(page);
    await meanings(page).getByRole('button', { name: 'Improve with Claude' }).click();
    await expect(meanings(page).getByText("Claude couldn't improve the meanings")).toBeVisible();
    await expectScreenshots(improveButton(page), 'claude-meanings-failed');
  });
});

async function askAboutLishmor(page: Page) {
  await typeLishmor(page);
  await improve(page);
  await expect(meanings(page).getByRole('checkbox', { name: 'to look after' })).toBeVisible();
}

async function improve(page: Page) {
  await meanings(page).getByRole('button', { name: 'Improve with Claude' }).click();
}

function meanings(page: Page) {
  return sectionTitled(page, 'Meanings');
}

function list(page: Page) {
  return meanings(page).getByRole('group', { name: 'English meaning', exact: true });
}

function row(page: Page, index: number) {
  return list(page).locator('> ul > li').nth(index);
}

// With the line under it.
function improveButton(page: Page) {
  return meanings(page).getByRole('button', { name: 'Improve with Claude' }).locator('../..');
}
